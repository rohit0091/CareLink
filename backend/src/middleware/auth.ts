import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { ROLES, type Role } from "@carelink/shared";
import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, getTableName } from "../adapters/dynamo.js";
import { errorResponse } from "./http.js";

export interface AuthContext {
  sub: string;
  email: string;
  role: Role;
  clinicIds: string[];
  requestId: string;
}

interface JwtAuthorizerClaims {
  sub?: string;
  email?: string;
  "cognito:groups"?: string[] | string;
}

export function extractAuthFromEvent(
  event: APIGatewayProxyEventV2
): { ok: true; sub: string; email: string; role: Role; requestId: string } | { ok: false; response: APIGatewayProxyResultV2 } {
  const requestId = event.requestContext?.requestId ?? "unknown";
  const authorizer = (event.requestContext as unknown as {
    authorizer?: { jwt?: { claims?: JwtAuthorizerClaims } };
  })?.authorizer;

  const claims = authorizer?.jwt?.claims;
  if (!claims || !claims.sub) {
    return {
      ok: false,
      response: errorResponse("AUTH_REQUIRED", "Authentication required", requestId),
    };
  }

  const rawGroups = claims["cognito:groups"];
  const groups = Array.isArray(rawGroups)
    ? rawGroups
    : typeof rawGroups === "string"
      ? rawGroups.replace(/^\[|\]$/g, "").split(/[\s,]+/).filter(Boolean)
      : [];

  // Highest privilege match if multiple, default to patient if no group
  const matchedRole =
    (["platform_admin", "clinic_admin", "doctor", "patient"] as Role[]).find((r) =>
      groups.includes(r)
    ) ?? "patient";

  if (!ROLES.includes(matchedRole)) {
    return {
      ok: false,
      response: errorResponse("FORBIDDEN", "Invalid role", requestId),
    };
  }

  return {
    ok: true,
    sub: claims.sub,
    email: claims.email ?? "",
    role: matchedRole,
    requestId,
  };
}

export async function getClinicMemberships(sub: string): Promise<string[]> {
  const res = await ddb.send(
    new QueryCommand({
      TableName: getTableName(),
      IndexName: "GSI1",
      KeyConditionExpression: "GSI1PK = :pk AND begins_with(GSI1SK, :sk)",
      ExpressionAttributeValues: {
        ":pk": `USER#${sub}`,
        ":sk": "MEMBER#",
      },
    })
  );
  return (res.Items ?? [])
    .map((item) => item.clinicId as string)
    .filter(Boolean);
}

export async function authenticateRequest(
  event: APIGatewayProxyEventV2
): Promise<{ ok: true; auth: AuthContext } | { ok: false; response: APIGatewayProxyResultV2 }> {
  const base = extractAuthFromEvent(event);
  if (!base.ok) return base;

  const clinicIds =
    base.role === "clinic_admin" || base.role === "doctor"
      ? await getClinicMemberships(base.sub)
      : [];

  return {
    ok: true,
    auth: {
      sub: base.sub,
      email: base.email,
      role: base.role,
      clinicIds,
      requestId: base.requestId,
    },
  };
}

export function requireRole(
  auth: AuthContext,
  allowedRoles: Role[]
): APIGatewayProxyResultV2 | null {
  if (!allowedRoles.includes(auth.role)) {
    return errorResponse(
      "FORBIDDEN",
      "You do not have permission to perform this action",
      auth.requestId
    );
  }
  return null;
}

/**
 * Enforces clinic tenant isolation. Returns 404 (not 403) for out-of-scope clinics
 * to prevent ID enumeration.
 */
export function requireClinicScope(
  auth: AuthContext,
  clinicId: string
): APIGatewayProxyResultV2 | null {
  if (auth.role === "platform_admin") return null;
  if (!auth.clinicIds.includes(clinicId)) {
    return errorResponse("NOT_FOUND", "Resource not found", auth.requestId);
  }
  return null;
}
