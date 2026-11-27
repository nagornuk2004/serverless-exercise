import { APIGatewayProxyHandler, APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { createDDbDocClient, response } from "../shared/util";
import { ScanCommand } from "@aws-sdk/lib-dynamodb";
import { Product } from "../shared/types";

const ddbDocClient = createDDbDocClient();

export const handler: APIGatewayProxyHandler = async (
  event: APIGatewayProxyEvent,
  context,
): Promise<APIGatewayProxyResult> => {
  try {
    console.log("Event: ", JSON.stringify(event));

    const commandOutput = await ddbDocClient.send(
      new ScanCommand({
        TableName: process.env.PRODUCTS_TABLE_NAME,
      }),
    );

    const body = { data: commandOutput.Items as Product[] };
    return response(200, body);
  } catch (error: any) {
    console.log(JSON.stringify(error));
    return response(500, error as Error);
  }
};
