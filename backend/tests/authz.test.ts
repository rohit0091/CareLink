import { describe, expect, it } from "vitest";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import {
  extractAuthFromEvent,
  requireClinicScope,
  requireRole,
  type AuthContext,
} from "../src/middleware/auth.js";

function makeEvent(claims?: Record<string, unknown>): APIGatewayProxyEventV2 {
  return {
    version: "2.0",
    routeKey: "GET /me",
    rawPath: "/me",
    rawQueryString: "",
    headers: {},
    requestContext: {
      accountId: "123",
      apiId: "api",
      domainName: "example.com",
      domainPrefix: "api",
      http: {
        method: "GET",
        path: "/me",
        protocol: "HTTP/1.1",
        sourceIp: "127.0.0.1",
        userAgent: "vitest",
      },
      requestId: "req-1",
      routeKey: "GET /me",
      stage: "v1",
      time: "",
      timeEpoch: 0,
      ...(claims ? { authorizer: { jwt: { claims } } } : {}),
    } as APIGatewayProxyEventV2["requestContext"],
    isBase64Encoded: false,
  };
}

describe("authz middleware", () => {
  it("returns AUTH_REQUIRED (401) when no JWT claims are present", () => {
    const res = extractAuthFromEvent(makeEvent());
    expect(res.ok).toBe(false);
    if (!res.ok) {
      const body = JSON.parse((res.response as { body: string }).body);
      expect((res.response as { statusCode: number }).statusCode).toBe(401);
      expect(body.error.code).toBe("AUTH_REQUIRED");
    }
  });

  it("extracts role from cognito:groups and defaults to patient", () => {
    const doc = extractAuthFromEvent(
      makeEvent({ sub: "u1", email: "d@example.com", "cognito:groups": ["doctor"] })
    );
    expect(doc.ok).toBe(true);
    if (doc.ok) expect(doc.role).toBe("doctor");

    const pat = extractAuthFromEvent(makeEvent({ sub: "u2", email: "p@example.com" }));
    expect(pat.ok).toBe(true);
    if (pat.ok) expect(pat.role).toBe("patient");
  });

  it("returns FORBIDDEN (403) when role is not allowed", () => {
    const auth: AuthContext = {
      sub: "u1",
      email: "p@example.com",
      role: "patient",
      clinicIds: [],
      requestId: "req-2",
    };
    const err = requireRole(auth, ["doctor", "clinic_admin"]);
    expect(err).not.toBeNull();
    const res = err as { statusCode: number; body: string };
    expect(res.statusCode).toBe(403);
    expect(JSON.parse(res.body).error.code).toBe("FORBIDDEN");
  });

  it("returns NOT_FOUND (404) for cross-clinic access", () => {
    const clinicAAdmin: AuthContext = {
      sub: "admin-a",
      email: "admin-a@example.com",
      role: "clinic_admin",
      clinicIds: ["clinic-a"],
      requestId: "req-3",
    };
    expect(requireClinicScope(clinicAAdmin, "clinic-a")).toBeNull();

    const cross = requireClinicScope(clinicAAdmin, "clinic-b");
    expect(cross).not.toBeNull();
    const res = cross as { statusCode: number; body: string };
    expect(res.statusCode).toBe(404);
    expect(JSON.parse(res.body).error.code).toBe("NOT_FOUND");
  });
});
