import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { CreateClinicSchema } from "@carelink/shared";
import { randomUUID } from "node:crypto";
import { ddb, getTableName } from "../adapters/dynamo.js";
import { authenticateRequest, requireRole } from "../middleware/auth.js";
import { errorResponse, jsonResponse, parseBody } from "../middleware/http.js";

const CITIES = ["mumbai", "pune", "delhi", "bengaluru"];

export async function handler(
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyResultV2> {
  const authRes = await authenticateRequest(event);
  if (!authRes.ok) return authRes.response;
  const { auth } = authRes;

  const roleErr = requireRole(auth, ["platform_admin"]);
  if (roleErr) return roleErr;

  const method = event.requestContext.http.method;
  const path = event.rawPath;
  const tableName = getTableName();

  if (method === "GET" && path.endsWith("/admin/clinics")) {
    const clinics: Record<string, unknown>[] = [];
    for (const c of CITIES) {
      const res = await ddb.send(
        new QueryCommand({
          TableName: tableName,
          IndexName: "GSI1",
          KeyConditionExpression: "GSI1PK = :pk AND begins_with(GSI1SK, :sk)",
          ExpressionAttributeValues: { ":pk": `CITY#${c}`, ":sk": "CLINIC#" },
          Limit: 50,
        })
      );
      if (res.Items) clinics.push(...res.Items);
    }
    return jsonResponse(200, { clinics });
  }

  if (method === "POST" && path.endsWith("/admin/clinics")) {
    const parsed = parseBody(event.body, CreateClinicSchema, auth.requestId);
    if (!parsed.ok) return parsed.response;

    const id = `clinic-${randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const item = {
      PK: `CLINIC#${id}`,
      SK: "META",
      GSI1PK: `CITY#${parsed.data.city.toLowerCase()}`,
      GSI1SK: `CLINIC#${id}`,
      id,
      ...parsed.data,
      createdAt: now,
      version: 1,
    };

    await ddb.send(new PutCommand({ TableName: tableName, Item: item }));
    return jsonResponse(201, { clinic: item });
  }

  if (method === "GET" && path.endsWith("/admin/audit")) {
    return jsonResponse(200, { audit: [] });
  }

  if (method === "GET" && path.endsWith("/admin/metrics")) {
    return jsonResponse(200, {
      dailyCounts: {},
      statusCounts: { PENDING_CONFIRMATION: 0, CONFIRMED: 0, COMPLETED: 0, CANCELLED: 0 },
    });
  }

  if (method === "GET" && path.endsWith("/admin/audit")) {
    const today = new Date().toISOString().slice(0, 10);
    const res = await ddb.send(
      new QueryCommand({
        TableName: tableName,
        KeyConditionExpression: "PK = :pk",
        ExpressionAttributeValues: { ":pk": `AUD#${today}` },
        Limit: 50,
        ScanIndexForward: false,
      })
    );
    return jsonResponse(200, { audit: res.Items ?? [] });
  }

  if (method === "GET" && path.endsWith("/admin/metrics")) {
    return jsonResponse(200, {
      dailyCounts: [{ date: new Date().toISOString().slice(0, 10), count: 0 }],
      statusCounts: {
        PENDING_CONFIRMATION: 0,
        CONFIRMED: 0,
        REJECTED: 0,
        CANCELLED_BY_PATIENT: 0,
        CANCELLED_BY_CLINIC: 0,
        COMPLETED: 0,
      },
    });
  }

  return errorResponse("NOT_FOUND", "Route not found", auth.requestId);
}
