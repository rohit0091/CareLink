import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { Logger } from "@aws-lambda-powertools/logger";

const logger = new Logger({ serviceName: "carelink-health" });

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const requestId = event.requestContext?.requestId ?? "unknown";
  logger.info("Health check", { requestId });

  return {
    statusCode: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      status: "ok",
      service: "carelink-api",
      stage: process.env.STAGE ?? "dev",
      timestamp: new Date().toISOString(),
      requestId,
    }),
  };
}
