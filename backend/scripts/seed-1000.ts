import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { BatchWriteCommand, DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

const DRY_RUN = process.argv.includes("--dry-run");
const REGION = process.env.AWS_REGION ?? "ap-south-1";
const TABLE_NAME = process.env.TABLE_NAME ?? "carelink-dev-data";
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: REGION }));

async function writeBatchWithBackoff(
  items: Array<{ PutRequest: { Item: Record<string, unknown> } }>,
  maxRetries = 5
) {
  if (DRY_RUN) return;
  let pending = items;
  for (let attempt = 0; attempt <= maxRetries && pending.length > 0; attempt++) {
    const res = await ddb.send(new BatchWriteCommand({ RequestItems: { [TABLE_NAME]: pending } }));
    const unprocessed = res.UnprocessedItems?.[TABLE_NAME] ?? [];
    if (unprocessed.length === 0) return;
    pending = unprocessed as typeof items;
    await new Promise((r) => setTimeout(r, 100 * 2 ** attempt));
  }
}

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

  let batches = 0;
  for (let i = 0; i < items.length; i += 25) {
    await writeBatchWithBackoff(items.slice(i, i + 25));
    batches += 1;
  }
  console.log(
    `${DRY_RUN ? "[DRY-RUN] " : ""}Prepared ${items.length} synthetic records in ${batches} batches (25/batch, exponential backoff).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
