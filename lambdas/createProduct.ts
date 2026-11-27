import { APIGatewayProxyHandler, APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { isResponse, createDDbDocClient, parseJsonObject, response } from "../shared/util";
import { Product } from "../shared/types";
import Ajv from "ajv";
import schema from "../shared/types.schema.json";

const ajv = new Ajv();
const isValidProductPayload = ajv.compile<Product>(schema.definitions["Product"] || {});

const ddbDocClient = createDDbDocClient();

export const handler: APIGatewayProxyHandler = async (
  event: APIGatewayProxyEvent,
  context,
): Promise<APIGatewayProxyResult> => {
  try {
    console.log("Event: ", JSON.stringify(event));
    const body = parseJsonObject(event);
    if (isResponse(body)) return body;

    if (!isValidProductPayload(body)) {
      return response(400, {
        message: "Incorrect type. Must match the Product schema",
        schema: schema.definitions["Product"],
      });
    }
    await ddbDocClient.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: process.env.PRODUCTS_TABLE_NAME,
              Item: body,
            },
          },
        ],
      }),
    );
    return response(201, { message: "Product added", data: body });
  } catch (error: any) {
    console.log(JSON.stringify(error));
    return response(500, error as Error);
  }
};
