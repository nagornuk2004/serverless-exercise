import { APIGatewayProxyHandler, APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { isResponse, parseJsonObject, response } from "../shared/util";
import { Order } from "../shared/types";
import { SendMessageCommand, SQSClient } from "@aws-sdk/client-sqs";
import Ajv from "ajv";
import schema from "../shared/types.schema.json";

const ajv = new Ajv();
const isValidOrderPayload = ajv.compile<Order>(schema.definitions["Order"] || {});

const sqsClient = new SQSClient();

export const handler: APIGatewayProxyHandler = async (
  event: APIGatewayProxyEvent,
  context,
): Promise<APIGatewayProxyResult> => {
  try {
    console.log("Event: ", JSON.stringify(event));
    const body = parseJsonObject(event);
    if (isResponse(body)) return body;

    if (!isValidOrderPayload(body)) {
      return response(400, {
        message: "Incorrect type. Must match the Order schema",
        schema: schema.definitions["Order"],
      });
    }

    const command = new SendMessageCommand({
      QueueUrl: process.env.ORDER_QUEUE,
      MessageBody: JSON.stringify(body),
    });

    const commandResponse = await sqsClient.send(command);
    console.log(commandResponse);
    return response(201, { message: "Order added to queue for processing", response: commandResponse });
  } catch (error: any) {
    console.log(JSON.stringify(error));
    return response(500, error as Error);
  }
};
