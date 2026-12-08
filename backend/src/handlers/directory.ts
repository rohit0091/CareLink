import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { GetCommand, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { UpdateScheduleSchema } from "@carelink/shared";
import { ddb, getTableName } from "../adapters/dynamo.js";
import { authenticateRequest, requireClinicScope, requireRole } from "../middleware/auth.js";
import { errorResponse, jsonResponse, parseBody } from "../middleware/http.js";

const SPECIALIZATIONS = ["general medicine", "dermatology", "pediatrics"];
const CITIES = ["mumbai", "pune"];

function generateSlotsForDate(
  dateStr: string,
  windows: Array<{ dayOfWeek: number; startTime: string; endTime: string }>,
  slotMinutes: number,
  bookedStarts: Set<string>
): Array<{ startUtc: string; localTime: string; available: boolean }> {
  // Parse dateStr (YYYY-MM-DD) in Asia/Kolkata (+05:30)
  const [y, m, d] = dateStr.split("-").map(Number);
  const istMidnight = new Date(Date.UTC(y, m - 1, d, 0, 0, 0) - 5.5 * 3600 * 1000);
  const istDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();

  const slots: Array<{ startUtc: string; localTime: string; available: boolean }> = [];
  for (const w of windows) {
    if (w.dayOfWeek !== istDay) continue;
    const [sh, sm] = w.startTime.split(":").map(Number);
    const [eh, em] = w.endTime.split(":").map(Number);
    let curMin = sh * 60 + sm;
    const endMin = eh * 60 + em;

    while (curMin + slotMinutes <= endMin) {
      const hh = String(Math.floor(curMin / 60)).padStart(2, "0");
      const mm = String(curMin % 60).padStart(2, "0");
      const slotUtc = new Date(istMidnight.getTime() + curMin * 60 * 1000).toISOString();
      slots.push({
        startUtc: slotUtc,
        localTime: `${hh}:${mm}`,
        available: !bookedStarts.has(slotUtc),
      });
      curMin += slotMinutes;
    }
  }
  return slots;
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const authRes = await authenticateRequest(event);
  if (!authRes.ok) return authRes.response;
  const { auth } = authRes;

  const method = event.requestContext.http.method;
  const path = event.rawPath;
  const tableName = getTableName();
  const qs = event.queryStringParameters ?? {};

  // GET /clinics (via GSI1 CITY#<city>)
  if (method === "GET" && path.endsWith("/clinics")) {
    const cityFilter = qs.city?.toLowerCase();
    const citiesToQuery = cityFilter ? [cityFilter] : CITIES;
    const items: Record<string, unknown>[] = [];
    for (const c of citiesToQuery) {
      const res = await ddb.send(
        new QueryCommand({
          TableName: tableName,
          IndexName: "GSI1",
          KeyConditionExpression: "GSI1PK = :pk AND begins_with(GSI1SK, :sk)",
          ExpressionAttributeValues: { ":pk": `CITY#${c}`, ":sk": "CLINIC#" },
          Limit: 50,
        })
      );
      if (res.Items) items.push(...res.Items);
    }
    return jsonResponse(200, { clinics: items.slice(0, 50) });
  }

  // GET /doctors (via GSI2 SPEC#<spec>)
  if (method === "GET" && path.endsWith("/doctors")) {
    const specFilter = qs.specialization?.toLowerCase();
    const clinicFilter = qs.clinicId;
    const specsToQuery = specFilter ? [specFilter] : SPECIALIZATIONS;
    const items: Record<string, unknown>[] = [];

    for (const spec of specsToQuery) {
      const res = await ddb.send(
        new QueryCommand({
          TableName: tableName,
          IndexName: "GSI2",
          KeyConditionExpression: "GSI2PK = :pk",
          ExpressionAttributeValues: { ":pk": `SPEC#${spec}` },
          Limit: 50,
        })
      );
      if (res.Items) items.push(...res.Items);
    }

    const filtered = clinicFilter
      ? items.filter((d) => d.clinicId === clinicFilter)
      : items;
    return jsonResponse(200, { doctors: filtered.slice(0, 50) });
  }

  // GET /doctors/{id}/availability?from=YYYY-MM-DD&to=YYYY-MM-DD&clinicId=...
  const availMatch = path.match(/\/doctors\/([^/]+)\/availability$/);
  if (method === "GET" && availMatch) {
    const doctorId = availMatch[1];
    const docRes = await ddb.send(
      new GetCommand({
        TableName: tableName,
        Key: { PK: `DOCTOR#${doctorId}`, SK: "PROFILE" },
      })
    );
    if (!docRes.Item) {
      return errorResponse("NOT_FOUND", "Doctor not found", auth.requestId);
    }

    const clinicId = qs.clinicId ?? (docRes.Item.clinicId as string);
    const schedRes = await ddb.send(
      new GetCommand({
        TableName: tableName,
        Key: { PK: `DOCTOR#${doctorId}`, SK: `SCHED#${clinicId}` },
      })
    );
    if (!schedRes.Item) {
      return jsonResponse(200, { doctorId, clinicId, days: [] });
    }

    const fromDate = qs.from ?? new Date().toISOString().slice(0, 10);
    const toDate = qs.to ?? fromDate;
    const windows = (schedRes.Item.windows ?? []) as Array<{
      dayOfWeek: number;
      startTime: string;
      endTime: string;
    }>;
    const slotMinutes = (schedRes.Item.slotMinutes as number) ?? 30;

    const days: Array<{ date: string; slots: ReturnType<typeof generateSlotsForDate> }> = [];
    const start = new Date(`${fromDate}T00:00:00Z`);
    const end = new Date(`${toDate}T00:00:00Z`);
    for (
      let d = new Date(start);
      d <= end && days.length < 7;
      d.setUTCDate(d.getUTCDate() + 1)
    ) {
      const dateStr = d.toISOString().slice(0, 10);
      const bookedRes = await ddb.send(
        new QueryCommand({
          TableName: tableName,
          KeyConditionExpression: "PK = :pk AND begins_with(SK, :sk)",
          ExpressionAttributeValues: {
            ":pk": `DOCTOR#${doctorId}#${dateStr}`,
            ":sk": "SLOT#",
          },
        })
      );
      const bookedStarts = new Set(
        (bookedRes.Items ?? []).map((i) => i.startUtc as string)
      );
      days.push({
        date: dateStr,
        slots: generateSlotsForDate(dateStr, windows, slotMinutes, bookedStarts),
      });
    }

    return jsonResponse(200, { doctorId, clinicId, timezone: "Asia/Kolkata", days });
  }

  // GET /doctors/{id}
  const docMatch = path.match(/\/doctors\/([^/]+)$/);
  if (method === "GET" && docMatch) {
    const doctorId = docMatch[1];
    const res = await ddb.send(
      new GetCommand({
        TableName: tableName,
        Key: { PK: `DOCTOR#${doctorId}`, SK: "PROFILE" },
      })
    );
    if (!res.Item) {
      return errorResponse("NOT_FOUND", "Doctor not found", auth.requestId);
    }
    return jsonResponse(200, { doctor: res.Item });
  }

  // PUT /doctor/schedule/{clinicId}
  const schedMatch = path.match(/\/doctor\/schedule\/([^/]+)$/);
  if (method === "PUT" && schedMatch) {
    const roleErr = requireRole(auth, ["doctor"]);
    if (roleErr) return roleErr;

    const clinicId = schedMatch[1];
    const scopeErr = requireClinicScope(auth, clinicId);
    if (scopeErr) return scopeErr;

    const parsed = parseBody(event.body, UpdateScheduleSchema, auth.requestId);
    if (!parsed.ok) return parsed.response;

    await ddb.send(
      new PutCommand({
        TableName: tableName,
        Item: {
          PK: `DOCTOR#${auth.sub}`,
          SK: `SCHED#${clinicId}`,
          doctorId: auth.sub,
          clinicId,
          slotMinutes: parsed.data.slotMinutes,
          windows: parsed.data.windows,
          updatedAt: new Date().toISOString(),
        },
      })
    );
    return jsonResponse(200, { updated: true, clinicId });
  }

  return errorResponse("NOT_FOUND", "Route not found", auth.requestId);
}
