import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { BatchWriteCommand, DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

const REGION = process.env.AWS_REGION ?? "ap-south-1";
const TABLE_NAME = process.env.TABLE_NAME ?? "carelink-dev-data";
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: REGION }));

async function main() {
  const now = new Date().toISOString();
  const items = Array.from({ length: 1000 }, (_, i) => ({
    PutRequest: {
      Item: {
        PK: `APPT#synth-${String(i).padStart(4, "0")}`,
        SK: "META",
        GSI1PK: `PATIENT#synth-patient-${i % 20}`,
        GSI1SK: `APPT#${now}#${i}`,
        id: `synth-${i}`,
        clinicId: i % 2 === 0 ? "clinic-alpha" : "clinic-beta",
        status: i % 3 === 0 ? "CONFIRMED" : "PENDING_CONFIRMATION",
        createdAt: now,
      },
    },
  }));

  for (let i = 0; i < items.length; i += 25) {
    await ddb.send(
      new BatchWriteCommand({
        RequestItems: { [TABLE_NAME]: items.slice(i, i + 25) },
      })
    );
  }
  console.log("Seeded 1000 synthetic appointment records.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
