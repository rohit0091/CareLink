import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { Logger } from "@aws-lambda-powertools/logger";
import { UpdateMeSchema } from "@carelink/shared";
import { ddb, getTableName } from "../adapters/dynamo.js";
import { authenticateRequest } from "../middleware/auth.js";
import { errorResponse, jsonResponse, parseBody } from "../middleware/http.js";

const logger = new Logger({ serviceName: "carelink-me" });

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const authRes = await authenticateRequest(event);
  if (!authRes.ok) return authRes.response;
  const { auth } = authRes;

  const method = event.requestContext.http.method;
  const tableName = getTableName();
  const pk = `USER#${auth.sub}`;
  const sk = "PROFILE";

  if (method === "GET") {
    const res = await ddb.send(
      new GetCommand({
        TableName: tableName,
        Key: { PK: pk, SK: sk },
      })
    );

    if (!res.Item) {
      // Auto-provision minimal profile on first login
      const now = new Date().toISOString();
      const profile = {
        PK: pk,
        SK: sk,
        sub: auth.sub,
        email: auth.email,
        role: auth.role,
        fullName: auth.email.split("@")[0] ?? "User",
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      await ddb.send(new PutCommand({ TableName: tableName, Item: profile }));
      return jsonResponse(200, {
        sub: profile.sub,
        email: profile.email,
        role: auth.role,
        clinicIds: auth.clinicIds,
        fullName: profile.fullName,
      });
    }

    return jsonResponse(200, {
      sub: auth.sub,
      email: res.Item.email ?? auth.email,
      role: auth.role,
      clinicIds: auth.clinicIds,
      fullName: res.Item.fullName,
      phone: res.Item.phone,
    });
  }

  if (method === "PATCH") {
    const parsed = parseBody(event.body, UpdateMeSchema, auth.requestId);
    if (!parsed.ok) return parsed.response;

    const now = new Date().toISOString();
    const updates: string[] = ["updatedAt = :now"];
    const values: Record<string, unknown> = { ":now": now };

    if (parsed.data.fullName !== undefined) {
      updates.push("fullName = :fullName");
      values[":fullName"] = parsed.data.fullName;
    }
    if (parsed.data.phone !== undefined) {
      updates.push("phone = :phone");
      values[":phone"] = parsed.data.phone;
    }

    await ddb.send(
      new UpdateCommand({
        TableName: tableName,
        Key: { PK: pk, SK: sk },
        UpdateExpression: `SET ${updates.join(", ")}`,
        ExpressionAttributeValues: values,
      })
    );

    logger.info("Updated profile", { sub: auth.sub, requestId: auth.requestId });
    return jsonResponse(200, { updated: true });
  }

  return errorResponse("NOT_FOUND", "Route not found", auth.requestId);
}
