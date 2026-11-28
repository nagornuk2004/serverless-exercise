import * as cdk from "aws-cdk-lib";
import * as lambdanode from "aws-cdk-lib/aws-lambda-nodejs";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as custom from "aws-cdk-lib/custom-resources";
import * as apig from "aws-cdk-lib/aws-apigateway";
import * as sqs from "aws-cdk-lib/aws-sqs";
import * as sns from "aws-cdk-lib/aws-sns";
import * as subs from "aws-cdk-lib/aws-sns-subscriptions";
import * as events from "aws-cdk-lib/aws-lambda-event-sources";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as iam from "aws-cdk-lib/aws-iam";
import { generateBatch } from "../shared/util";
import { products } from "../seed/store";

import { Construct } from "constructs";
import { SES_SENDER_EMAIL } from "../env";

export class ServerlessStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Tables

    const productsTable = new dynamodb.Table(this, "ProductsTable", {
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      partitionKey: { name: "id", type: dynamodb.AttributeType.NUMBER },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      tableName: "Products",
    });

    const ordersTable = new dynamodb.Table(this, "OrdersTable", {
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      partitionKey: { name: "id", type: dynamodb.AttributeType.NUMBER },
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      tableName: "Orders",
    });

    // Initial Entries

    new custom.AwsCustomResource(this, "storeddbInitData", {
      onCreate: {
        service: "DynamoDB",
        action: "batchWriteItem",
        parameters: {
          RequestItems: {
            [productsTable.tableName]: generateBatch(products),
          },
        },
        physicalResourceId: custom.PhysicalResourceId.of("storeddbInitData"),
      },
      policy: custom.AwsCustomResourcePolicy.fromSdkCalls({
        resources: [productsTable.tableArn, ordersTable.tableArn],
      }),
    });

    // Queues

    const failedOrderQueue = new sqs.Queue(this, "failedOrderQueue", {
      receiveMessageWaitTime: cdk.Duration.seconds(5),
    });

    const orderProcessingQueue = new sqs.Queue(this, "orderProcessingQueue", {
      receiveMessageWaitTime: cdk.Duration.seconds(5),
      deadLetterQueue: {
        queue: failedOrderQueue,
        maxReceiveCount: 1,
      },
    });

    const processOrderEvenSource = new events.SqsEventSource(orderProcessingQueue, {
      batchSize: 5,
      maxBatchingWindow: cdk.Duration.seconds(5),
      reportBatchItemFailures: true,
    });

    const logFailedOrderSource = new events.SqsEventSource(failedOrderQueue, {
      batchSize: 5,
      maxBatchingWindow: cdk.Duration.seconds(5),
    });

    // Topics

    const newReceiptTopic = new sns.Topic(this, "NewReceiptTopic", {
      displayName: "New receipt topic",
    });

    // Lambdas

    const appFn = (name: string, entry: string, environment: Record<string, string> = {}) =>
      new lambdanode.NodejsFunction(this, name, {
        architecture: lambda.Architecture.ARM_64,
        runtime: lambda.Runtime.NODEJS_22_X,
        entry: `${__dirname}/../lambdas/${entry}`,
        timeout: cdk.Duration.seconds(10),
        memorySize: 128,
        environment: {
          PRODUCTS_TABLE_NAME: productsTable.tableName,
          ORDER_TABLE_NAME: ordersTable.tableName,
          REGION: this.region,
          ...environment,
        },
      });

    const getAllProductsFn = appFn("GetAllProducts", "getAllProducts.ts");
    const createProductFn = appFn("CreateProduct", "createProduct.ts");

    productsTable.grantReadData(getAllProductsFn);
    productsTable.grantReadWriteData(createProductFn);

    const getAllOrdersFn = appFn("GetAllOrders", "getAllOrders.ts");
    const createOrderFn = appFn("CreateOrder", "createOrder.ts", {
      ORDER_QUEUE: orderProcessingQueue.queueUrl,
    });
    const processOrderFn = appFn("ProcessOrder", "processOrder.ts", {
      RECEIPT_TOPIC_ARN: newReceiptTopic.topicArn,
    });

    ordersTable.grantReadData(getAllOrdersFn);
    ordersTable.grantReadWriteData(processOrderFn);
    productsTable.grantReadData(processOrderFn);
    orderProcessingQueue.grantSendMessages(createOrderFn);

    processOrderFn.addEventSource(processOrderEvenSource);

    newReceiptTopic.grantPublish(processOrderFn);

    const logFailedOrderFn = appFn("LogFailedOrder", "logFailedOrder.ts");

    logFailedOrderFn.addEventSource(logFailedOrderSource);

    // Bucket

    const receiptsBucket = new s3.Bucket(this, "receipts", {
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      publicReadAccess: false,
    });

    // More Lambdas

    const storeReceiptFn = appFn("StoreReceipt", "storeReceipt.ts", {
      BUCKET_NAME: receiptsBucket.bucketName,
    });

    newReceiptTopic.addSubscription(new subs.LambdaSubscription(storeReceiptFn));
    receiptsBucket.grantWrite(storeReceiptFn);

    const sendReceiptFn = appFn("SendReceipt", "sendReceipt.ts", {
      SENDER_EMAIL: SES_SENDER_EMAIL,
    });

    newReceiptTopic.addSubscription(new subs.LambdaSubscription(sendReceiptFn));
    sendReceiptFn.addToRolePolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: ["ses:SendEmail", "ses:SendRawEmail", "ses:SendTemplatedEmail"],
        resources: ["*"],
      }),
    );

    // REST API

    const api = new apig.RestApi(this, "StoreAPI", {
      description: "Store API",
      deployOptions: {
        stageName: "dev",
      },
      // 👇 enable CORS
      defaultCorsPreflightOptions: {
        allowHeaders: ["Content-Type", "X-Amz-Date"],
        allowMethods: ["OPTIONS", "GET", "POST", "PUT", "PATCH", "DELETE"],
        allowOrigins: ["*"],
      },
    });

    const productsEndpoint = api.root.addResource("products");
    productsEndpoint.addMethod("POST", new apig.LambdaIntegration(createProductFn, { proxy: true }));
    productsEndpoint.addMethod("GET", new apig.LambdaIntegration(getAllProductsFn, { proxy: true }));

    const ordersEndpoint = api.root.addResource("orders");
    ordersEndpoint.addMethod("POST", new apig.LambdaIntegration(createOrderFn, { proxy: true }));
    ordersEndpoint.addMethod("GET", new apig.LambdaIntegration(getAllOrdersFn, { proxy: true }));
  }
}
