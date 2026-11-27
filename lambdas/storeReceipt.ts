import { SNSHandler } from "aws-lambda";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const s3Client = new S3Client();

export const handler: SNSHandler = async (event) => {
  for (const record of event.Records) {
    const order = JSON.parse(record.Sns.Message);

    await s3Client.send(
      new PutObjectCommand({
        Bucket: process.env.BUCKET_NAME,
        Key: `receipts/${order.id}.json`,
        Body: JSON.stringify(order),
        ContentType: "application/json",
      }),
    );
  }
};
