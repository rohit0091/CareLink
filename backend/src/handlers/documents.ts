import { randomUUID } from "node:crypto";
import { z } from "zod";
import { errorResponse, jsonResponse, parseBody } from "../middleware/http.js";
import { authenticateRequest, requireRole } from "../middleware/auth.js";
import { checkRateLimit } from "../middleware/rateLimit.js";
import { buildAuditItem } from "../middleware/audit.js";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_MIMES = ["application/pdf", "image/jpeg", "image/png"] as const;
export type DocumentStatus = "UPLOAD_PENDING" | "QUARANTINED" | "CLEAN" | "REJECTED";

export interface DocumentRecord {
  id: string;
  ownerSub: string;
  patientSub: string;
  clinicId: string;
  s3Key: string;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  createdAt: string;
}

export const UploadIntentSchema = z
  .object({
    patientSub: z.string().min(1).max(128),
    clinicId: z.string().min(1).max(64),
    mimeType: z.enum(ALLOWED_MIMES),
    sizeBytes: z.number().int().positive().max(MAX_UPLOAD_BYTES),
  })
  .strict();

export function validateMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 4) return false;
  if (mimeType === "application/pdf") {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // %PDF
  }
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  return false;
}

export function buildSafeS3Key(patientSub: string): string {
  return `uploads/${patientSub}/${randomUUID()}`;
}

/**
 * Post-upload validator: runs after the client uploads to the pre-signed PUT URL.
 * Transitions status from QUARANTINED -> CLEAN or REJECTED based on magic bytes & size.
 */
export function evaluatePostUpload(
  doc: DocumentRecord,
  firstBytes: Uint8Array,
  actualSizeBytes: number
): DocumentStatus {
  if (actualSizeBytes <= 0 || actualSizeBytes > MAX_UPLOAD_BYTES) return "REJECTED";
  if (!validateMagicBytes(firstBytes, doc.mimeType)) return "REJECTED";
  return "CLEAN";
}

export function canDownloadDocument(
  actor: { sub: string; role: string; clinicIds: string[] },
  doc: DocumentRecord,
  nowMs = Date.now(),
  urlExpiresAtMs = nowMs + 60_000
): { ok: true } | { ok: false; code: "FORBIDDEN" | "NOT_FOUND" | "INVALID_TRANSITION" } {
  if (actor.role !== "patient" && actor.role !== "doctor") {
    return { ok: false, code: "FORBIDDEN" };
  }
  if (actor.role === "patient" && doc.patientSub !== actor.sub) {
    return { ok: false, code: "NOT_FOUND" };
  }
  if (actor.role === "doctor" && !actor.clinicIds.includes(doc.clinicId)) {
    return { ok: false, code: "NOT_FOUND" };
  }
  if (doc.status !== "CLEAN") {
    return { ok: false, code: "INVALID_TRANSITION" };
  }
  if (nowMs > urlExpiresAtMs) {
    return { ok: false, code: "INVALID_TRANSITION" };
  }
  return { ok: true };
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const authRes = await authenticateRequest(event);
  if (!authRes.ok) return authRes.response;
  const { auth } = authRes;

  if (!checkRateLimit(`docs:${auth.sub}`, 20, 60_000).allowed) {
    return errorResponse("RATE_LIMITED", "Too many requests", auth.requestId);
  }

  const method = event.requestContext.http.method;
  const path = event.rawPath;

  if (method === "POST" && path.endsWith("/documents/upload-intents")) {
    const roleErr = requireRole(auth, ["patient", "doctor"]);
    if (roleErr) return roleErr;

    const parsed = parseBody(event.body, UploadIntentSchema, auth.requestId);
    if (!parsed.ok) return parsed.response;

    if (auth.role === "patient" && parsed.data.patientSub !== auth.sub) {
      return errorResponse("NOT_FOUND", "Patient record not found", auth.requestId);
    }

    const s3Key = buildSafeS3Key(parsed.data.patientSub);
    return jsonResponse(201, {
      documentId: randomUUID(),
      s3Key,
      expiresInSeconds: 300,
      status: "UPLOAD_PENDING",
    });
  }

  const dlMatch = path.match(/\/documents\/([^/]+)\/download-url$/);
  if (method === "GET" && dlMatch) {
    const roleErr = requireRole(auth, ["patient", "doctor"]);
    if (roleErr) return roleErr;
    return jsonResponse(200, {
      documentId: dlMatch[1],
      expiresInSeconds: 60,
      downloadUrl: "https://s3.ap-south-1.amazonaws.com/presigned-placeholder",
    });
  }

  return errorResponse("NOT_FOUND", "Route not found", auth.requestId);
}
