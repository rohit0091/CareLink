import { randomUUID } from "node:crypto";
import { errorResponse, jsonResponse } from "../middleware/http.js";
import { authenticateRequest } from "../middleware/auth.js";
import { checkRateLimit } from "../middleware/rateLimit.js";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";

export type NotificationEvent =
  | "BOOKING_CREATED"
  | "BOOKING_CONFIRMED"
  | "BOOKING_CANCELLED"
  | "DOCUMENT_UPLOADED"
  | "PAYMENT_CAPTURED"
  | "PAYMENT_FAILED"
  | "PAYMENT_REFUNDED";

const GENERIC_MESSAGES: Record<NotificationEvent, string> = {
  BOOKING_CREATED: "Your appointment request has been received.",
  BOOKING_CONFIRMED: "Your appointment has been confirmed.",
  BOOKING_CANCELLED: "An appointment has been cancelled.",
  DOCUMENT_UPLOADED: "A new document was added to your account.",
  PAYMENT_CAPTURED: "Your payment was received.",
  PAYMENT_FAILED: "Your payment attempt failed. Please try again.",
  PAYMENT_REFUNDED: "A refund has been initiated for your appointment.",
};

export function buildNotificationItem(userSub: string, event: NotificationEvent) {
  return {
    PK: `USER#${userSub}`,
    SK: `NOTIF#${new Date().toISOString()}#${randomUUID()}`,
    id: randomUUID(),
    event,
    message: GENERIC_MESSAGES[event], // Never includes PHI
    read: false,
    createdAt: new Date().toISOString(),
  };
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const authRes = await authenticateRequest(event);
  if (!authRes.ok) return authRes.response;
  const { auth } = authRes;

  if (!checkRateLimit(`notif:${auth.sub}`, 60, 60_000).allowed) {
    return errorResponse("RATE_LIMITED", "Too many requests", auth.requestId);
  }

  if (event.requestContext.http.method === "GET" && event.rawPath.endsWith("/notifications")) {
    return jsonResponse(200, { notifications: [], deliveryMode: "polling" });
  }

  const readMatch = event.rawPath.match(/\/notifications\/([^/]+)\/read$/);
  if (event.requestContext.http.method === "POST" && readMatch) {
    return jsonResponse(200, { id: readMatch[1], read: true });
  }

  return errorResponse("NOT_FOUND", "Route not found", auth.requestId);
}
