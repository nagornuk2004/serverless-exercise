import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { Order, OrderItem } from "../shared/types";

const ses = new SESv2Client();

export const handler = async (event: any) => {
  for (const record of event.Records) {
    const order = JSON.parse(record.Sns.Message) as Order;

    const itemList = order.orderItems
      .map((item: OrderItem) => `Item ID: ${item.productId} x${item.quantity}`)
      .join("\n");

    const command = new SendEmailCommand({
      FromEmailAddress: process.env.SENDER_EMAIL,

      Destination: {
        ToAddresses: [order.customerEmail],
      },

      Content: {
        Simple: {
          Subject: {
            Data: `Order confirmation #${order.id}`,
          },
          Body: {
            Text: {
              Data: `
Thank you for your order!

Your order has been successfully processed.

Order ID: ${order.id}

Items:
${itemList}

Total: €${order.totalPrice}
`,
            },
          },
        },
      },
    });

    await ses.send(command);
  }
};
