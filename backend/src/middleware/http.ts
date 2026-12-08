import type { APIGatewayProxyResultV2 } from "aws-lambda";
import {
  ERROR_HTTP_STATUS,
  type ApiErrorBody,
  type ErrorCode,
} from "@carelink/shared";
import type { ZodSchema } from "zod";

export function jsonResponse(
  statusCode: number,
  body: unknown
): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

export function errorResponse(
  code: ErrorCode,
  message: string,
  requestId: string,
  details?: Record<string, unknown>
): APIGatewayProxyResultV2 {
  const payload: ApiErrorBody = {
    error: {
      code,
      message,
      requestId,
      ...(details ? { details } : {}),
    },
  };
  return jsonResponse(ERROR_HTTP_STATUS[code], payload);
}

export function parseBody<T>(
  rawBody: string | undefined,
  schema: ZodSchema<T>,
  requestId: string
): { ok: true; data: T } | { ok: false; response: APIGatewayProxyResultV2 } {
  let parsedJson: unknown;
  try {
    parsedJson = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    return {
      ok: false,
      response: errorResponse("VALIDATION_FAILED", "Invalid JSON body", requestId),
    };
  }

  const result = schema.safeParse(parsedJson);
  if (!result.success) {
    return {
      ok: false,
      response: errorResponse("VALIDATION_FAILED", "Request validation failed", requestId, {
        issues: result.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      }),
    };
  }

  return { ok: true, data: result.data };
}
