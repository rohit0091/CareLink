import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import {
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { Logger } from "@aws-lambda-powertools/logger";
import {
  AppointmentActionBodySchema,
  CreateAppointmentSchema,
  evaluateAppointmentTransition,
  type AppointmentAction,
  type AppointmentStatus,
} from "@carelink/shared";
import { randomUUID } from "node:crypto";
import { ddb, getTableName } from "../adapters/dynamo.js";
import {
  authenticateRequest,
  requireClinicScope,
  requireRole,
  type AuthContext,
} from "../middleware/auth.js";
import { errorResponse, jsonResponse, parseBody } from "../middleware/http.js";
import { buildAuditItem } from "../middleware/audit.js";

const logger = new Logger({ serviceName: "carelink-appointments" });

function toIstDateString(isoUtc: string): string {
  const ms = new Date(isoUtc).getTime() + 5.5 * 3600 * 1000;
  return new Date(ms).toISOString().slice(0, 10);
}

function canAccessAppointment(
  auth: AuthContext,
  appt: Record<string, unknown>
): boolean {
  if (auth.role === "platform_admin") return true;
  if (auth.role === "patient") return appt.patientSub === auth.sub;
  if (auth.role === "doctor") return appt.doctorId === auth.sub;
  if (auth.role === "clinic_admin") {
    return auth.clinicIds.includes(appt.clinicId as string);
  }
  return false;
}

export async function handler(
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyResultV2> {
  const authRes = await authenticateRequest(event);
  if (!authRes.ok) return authRes.response;
  const { auth } = authRes;

  const method = event.requestContext.http.method;
  const path = event.rawPath;
  const tableName = getTableName();

  // POST /appointments
  if (method === "POST" && path.endsWith("/appointments")) {
    const roleErr = requireRole(auth, ["patient"]);
    if (roleErr) return roleErr;

    const parsed = parseBody(event.body, CreateAppointmentSchema, auth.requestId);
    if (!parsed.ok) return parsed.response;
    const { doctorId, clinicId, startUtc, notes } = parsed.data;

    // Verify doctor affiliation
    const affilRes = await ddb.send(
      new GetCommand({
        TableName: tableName,
        Key: { PK: `DOCTOR#${doctorId}`, SK: `AFFIL#${clinicId}` },
      })
    );
    if (!affilRes.Item) {
      return errorResponse(
        "NOT_FOUND",
        "Doctor or clinic affiliation not found",
        auth.requestId
      );
    }

    const autoConfirm = Boolean(affilRes.Item.autoConfirm);
    const status: AppointmentStatus = autoConfirm
      ? "CONFIRMED"
      : "PENDING_CONFIRMATION";
    const clinicLocalDate = toIstDateString(startUtc);
    const apptId = randomUUID();
    const now = new Date().toISOString();

    const apptItem = {
      PK: `APPT#${apptId}`,
      SK: "META",
      GSI1PK: `PATIENT#${auth.sub}`,
      GSI1SK: `APPT#${startUtc}#${apptId}`,
      GSI2PK: `CLINIC#${clinicId}`,
      GSI2SK: `APPT#${startUtc}#${apptId}`,
      GSI3PK: `DOCTOR#${doctorId}`,
      GSI3SK: `${startUtc}#${apptId}`,
      id: apptId,
      patientSub: auth.sub,
      patientEmail: auth.email,
      doctorId,
      clinicId,
      clinicLocalDate,
      startUtc,
      status,
      feeInr: affilRes.Item.feeInr ?? 500,
      notes: notes ?? "",
      createdAt: now,
      updatedAt: now,
      version: 1,
    };

    try {
      await ddb.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: tableName,
                Item: {
                  PK: `DOCTOR#${doctorId}#${clinicLocalDate}`,
                  SK: `SLOT#${startUtc}`,
                  doctorId,
                  clinicId,
                  startUtc,
                  apptId,
                  status: "BOOKED",
                  createdAt: now,
                },
                ConditionExpression: "attribute_not_exists(PK)",
              },
            },
            {
              Put: {
                TableName: tableName,
                Item: apptItem,
                ConditionExpression: "attribute_not_exists(PK)",
              },
            },
          ],
        })
      );
    } catch (err: unknown) {
      const name = (err as { name?: string })?.name;
      if (name === "TransactionCanceledException") {
        return errorResponse(
          "SLOT_TAKEN",
          "This slot is already booked",
          auth.requestId
        );
      }
      throw err;
    }

    logger.info("Appointment created", {
      apptId,
      status,
      requestId: auth.requestId,
      audit: buildAuditItem(auth.sub, "APPT_CREATED", apptId, clinicId),
    });
    return jsonResponse(201, { appointment: apptItem });
  }

  // GET /appointments
  if (method === "GET" && path.endsWith("/appointments")) {
    let res;
    if (auth.role === "patient") {
      res = await ddb.send(
        new QueryCommand({
          TableName: tableName,
          IndexName: "GSI1",
          KeyConditionExpression: "GSI1PK = :pk AND begins_with(GSI1SK, :sk)",
          ExpressionAttributeValues: {
            ":pk": `PATIENT#${auth.sub}`,
            ":sk": "APPT#",
          },
          Limit: 50,
          ScanIndexForward: false,
        })
      );
    } else if (auth.role === "doctor") {
      res = await ddb.send(
        new QueryCommand({
          TableName: tableName,
          IndexName: "GSI3",
          KeyConditionExpression: "GSI3PK = :pk",
          ExpressionAttributeValues: { ":pk": `DOCTOR#${auth.sub}` },
          Limit: 50,
          ScanIndexForward: false,
        })
      );
    } else if (auth.role === "clinic_admin") {
      const clinicId = auth.clinicIds[0];
      if (!clinicId) return jsonResponse(200, { appointments: [] });
      res = await ddb.send(
        new QueryCommand({
          TableName: tableName,
          IndexName: "GSI2",
          KeyConditionExpression: "GSI2PK = :pk AND begins_with(GSI2SK, :sk)",
          ExpressionAttributeValues: {
            ":pk": `CLINIC#${clinicId}`,
            ":sk": "APPT#",
          },
          Limit: 50,
          ScanIndexForward: false,
        })
      );
    } else {
      return errorResponse("FORBIDDEN", "Use clinic-scoped views", auth.requestId);
    }

    return jsonResponse(200, { appointments: res.Items ?? [] });
  }

  // POST /appointments/{id}/{confirm|reject|cancel|complete}
  const actionMatch = path.match(
    /\/appointments\/([^/]+)\/(confirm|reject|cancel|complete)$/
  );
  if (method === "POST" && actionMatch) {
    const [, apptId, action] = actionMatch as [string, string, AppointmentAction];
    const parsed = parseBody(
      event.body,
      AppointmentActionBodySchema,
      auth.requestId
    );
    if (!parsed.ok) return parsed.response;

    const existing = await ddb.send(
      new GetCommand({
        TableName: tableName,
        Key: { PK: `APPT#${apptId}`, SK: "META" },
      })
    );
    if (!existing.Item || !canAccessAppointment(auth, existing.Item)) {
      return errorResponse("NOT_FOUND", "Appointment not found", auth.requestId);
    }

    if (auth.role === "clinic_admin") {
      const scopeErr = requireClinicScope(auth, existing.Item.clinicId as string);
      if (scopeErr) return scopeErr;
    }

    const transition = evaluateAppointmentTransition({
      currentStatus: existing.Item.status as AppointmentStatus,
      action,
      actorRole: auth.role,
      reason: parsed.data.reason,
    });
    if (!transition.ok) {
      return errorResponse(transition.code, transition.message, auth.requestId);
    }

    const now = new Date().toISOString();
    const transactItems: NonNullable<
      ConstructorParameters<typeof TransactWriteCommand>[0]["TransactItems"]
    > = [
      {
        Update: {
          TableName: tableName,
          Key: { PK: `APPT#${apptId}`, SK: "META" },
          UpdateExpression:
            "SET #status = :nextStatus, updatedAt = :now, #version = #version + :one, actionReason = :reason",
          ConditionExpression: "#status = :expectedStatus",
          ExpressionAttributeNames: {
            "#status": "status",
            "#version": "version",
          },
          ExpressionAttributeValues: {
            ":nextStatus": transition.nextStatus,
            ":expectedStatus": existing.Item.status,
            ":now": now,
            ":one": 1,
            ":reason": parsed.data.reason ?? "",
          },
        },
      },
    ];

    if (transition.releasesSlot) {
      transactItems.push({
        Delete: {
          TableName: tableName,
          Key: {
            PK: `DOCTOR#${existing.Item.doctorId}#${existing.Item.clinicLocalDate}`,
            SK: `SLOT#${existing.Item.startUtc}`,
          },
        },
      });
    }

    await ddb.send(new TransactWriteCommand({ TransactItems: transactItems }));
    return jsonResponse(200, {
      id: apptId,
      status: transition.nextStatus,
      releasesSlot: transition.releasesSlot,
    });
  }

  // GET /appointments/{id}
  const getMatch = path.match(/\/appointments\/([^/]+)$/);
  if (method === "GET" && getMatch) {
    const apptId = getMatch[1];
    const existing = await ddb.send(
      new GetCommand({
        TableName: tableName,
        Key: { PK: `APPT#${apptId}`, SK: "META" },
      })
    );
    if (!existing.Item || !canAccessAppointment(auth, existing.Item)) {
      return errorResponse("NOT_FOUND", "Appointment not found", auth.requestId);
    }
    return jsonResponse(200, { appointment: existing.Item });
  }

  return errorResponse("NOT_FOUND", "Route not found", auth.requestId);
}
