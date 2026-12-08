import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { errorResponse, jsonResponse, parseBody } from "../middleware/http.js";
import { authenticateRequest, requireRole } from "../middleware/auth.js";
import { checkRateLimit } from "../middleware/rateLimit.js";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";

export type PaymentStatus = "CREATED" | "CAPTURED" | "FAILED" | "REFUNDED" | "PARTIALLY_REFUNDED";

export interface RazorpayGateway {
  createOrder(amountPaise: number, currency: string, receipt: string): Promise<{ id: string }>;
  refund(paymentId: string, amountPaise: number): Promise<{ id: string }>;
}

export const VerifyPaymentSchema = z
  .object({
    appointmentId: z.string().min(1),
    razorpayOrderId: z.string().min(1),
    razorpayPaymentId: z.string().min(1),
    razorpaySignature: z.string().min(1),
  })
  .strict();

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): boolean {
  const expected = createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function verifyWebhookSignature(rawBody: string, signature: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function evaluateRefund(
  capturedPaise: number,
  refundPaise: number,
  currentStatus: PaymentStatus
): { ok: true; nextStatus: PaymentStatus } | { ok: false; message: string } {
  if (currentStatus !== "CAPTURED" && currentStatus !== "PARTIALLY_REFUNDED") {
    return { ok: false, message: `Cannot refund payment in status ${currentStatus}` };
  }
  if (refundPaise <= 0 || refundPaise > capturedPaise) {
    return { ok: false, message: "Invalid refund amount" };
  }
  return {
    ok: true,
    nextStatus: refundPaise === capturedPaise ? "REFUNDED" : "PARTIALLY_REFUNDED",
  };
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const authRes = await authenticateRequest(event);
  if (!authRes.ok) return authRes.response;
  const { auth } = authRes;

  if (!checkRateLimit(`pay:${auth.sub}`, 10, 60_000).allowed) {
    return errorResponse("RATE_LIMITED", "Too many requests", auth.requestId);
  }

  const roleErr = requireRole(auth, ["patient"]);
  if (roleErr) return roleErr;

  if (event.requestContext.http.method === "POST" && event.rawPath.endsWith("/payments/verify-order")) {
    const parsed = parseBody(event.body, VerifyPaymentSchema, auth.requestId);
    if (!parsed.ok) return parsed.response;

    const secret = process.env.RAZORPAY_KEY_SECRET ?? "";
    const ok =
      secret.length > 0 &&
      verifyRazorpaySignature(
        parsed.data.razorpayOrderId,
        parsed.data.razorpayPaymentId,
        parsed.data.razorpaySignature,
        secret
      );

    if (!ok) {
      return errorResponse("VALIDATION_FAILED", "Invalid payment signature", auth.requestId);
    }
    return jsonResponse(200, {
      paymentId: randomUUID(),
      status: "CAPTURED",
      appointmentId: parsed.data.appointmentId,
    });
  }

  return errorResponse("NOT_FOUND", "Route not found", auth.requestId);
}
