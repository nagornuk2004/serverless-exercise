import { SQSHandler } from "aws-lambda";
import { Order } from "../shared/types";

export const handler: SQSHandler = async (event) => {
  console.log("Event ", JSON.stringify(event));
  for (const record of event.Records) {
    const order = JSON.parse(record.body) as Order;
    console.log("Failed to process order: ", order);
  }
};
