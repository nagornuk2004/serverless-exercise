import { SQSBatchItemFailure, SQSHandler } from "aws-lambda";
import { TransactWriteCommand, GetCommand } from "@aws-sdk/lib-dynamodb";
import { createDDbDocClient } from "../shared/util";
import { Order, Product } from "../shared/types";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";

const snsClient = new SNSClient();

const ddbDocClient = createDDbDocClient();

export const handler: SQSHandler = async (event) => {
  console.log("Event ", JSON.stringify(event));
  const batchItemFailures: SQSBatchItemFailure[] = [];
  for (const record of event.Records) {
    const order = JSON.parse(record.body) as Order;
    let totalPrice = 0;
    try {
      for (const orderItem of order.orderItems) {
        const commandOutput = await ddbDocClient.send(
          new GetCommand({
            TableName: process.env.PRODUCTS_TABLE_NAME,
            Key: { id: orderItem.productId },
          }),
        );
        totalPrice += (commandOutput.Item as Product).price * orderItem.quantity;
      }
      order.totalPrice = totalPrice;
      order.status = "COMPLETED";
      await ddbDocClient.send(
        new TransactWriteCommand({
          TransactItems: [
            ...order.orderItems.map(({ productId }) => ({
              ConditionCheck: {
                TableName: process.env.PRODUCTS_TABLE_NAME,
                Key: { id: productId },
                ConditionExpression: "attribute_exists(id)",
              },
            })),
            {
              Put: {
                TableName: process.env.ORDER_TABLE_NAME,
                Item: order,
              },
            },
          ],
        }),
      );
      await snsClient.send(
        new PublishCommand({
          TopicArn: process.env.RECEIPT_TOPIC_ARN,
          Message: JSON.stringify(order),
        }),
      );
    } catch (error: any) {
      console.log(JSON.stringify(error));
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }
  return { batchItemFailures };
};
