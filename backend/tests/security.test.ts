import { describe, expect, it } from "vitest";
import { CreateClinicSchema, CreateAppointmentSchema } from "@carelink/shared";
import { checkRateLimit } from "../src/middleware/rateLimit.js";

describe("security controls: rate limiter + XSS/SQLi validation", () => {
  it("enforces application-level rate limit", () => {
    const key = "user-rate-test";
    for (let i = 0; i < 5; i++) {
      expect(checkRateLimit(key, 5, 60_000, 1000).allowed).toBe(true);
    }
    expect(checkRateLimit(key, 5, 60_000, 1000).allowed).toBe(false);
    // Resets after window
    expect(checkRateLimit(key, 5, 60_000, 62_000).allowed).toBe(true);
  });

  it("rejects unknown fields (mass assignment / injection payloads)", () => {
    const res = CreateClinicSchema.safeParse({
      name: "Test Clinic",
      city: "Mumbai",
      address: "123 Street",
      role: "platform_admin", // injected field
    });
    expect(res.success).toBe(false);
  });

  it("rejects malformed datetime / SQLi in startUtc", () => {
    const res = CreateAppointmentSchema.safeParse({
      doctorId: "doc-1",
      clinicId: "clinic-alpha",
      startUtc: "2026-12-10'; DROP TABLE carelink;--",
    });
    expect(res.success).toBe(false);
  });
});
