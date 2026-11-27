import { APIGatewayProxyHandler, APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { isResponse, createDDbDocClient, parseJsonObject, response } from "../shared/util";
import { Order } from "../shared/types";
import Ajv from "ajv";
import schema from "../shared/types.schema.json";

const ajv = new Ajv();
const isValidOrderPayload = ajv.compile<Order>(schema.definitions["Order"] || {});

const ddbDocClient = createDDbDocClient();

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
    await ddbDocClient.send(
      new TransactWriteCommand({
        TransactItems: [
          ...body.orderItems.map(({ productId }) => ({
            ConditionCheck: {
              TableName: process.env.PRODUCTS_TABLE_NAME,
              Key: { id: productId },
              ConditionExpression: "attribute_exists(id)",
            },
          })),
          {
            Put: {
              TableName: process.env.ORDER_TABLE_NAME,
              Item: body,
            },
          },
        ],
      }),
    );
    return response(201, { message: "Order added", data: body });
  } catch (error: any) {
    console.log(JSON.stringify(error));

    if (error.name === "TransactionCanceledException") {
      return response(400, { message: "One or more products in the order do not exist" });
    }

    return response(500, error as Error);
  }
};
