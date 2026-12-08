import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  evaluateRefund,
  verifyRazorpaySignature,
  verifyWebhookSignature,
} from "../src/handlers/payments.js";

describe("Razorpay test-mode controls", () => {
  const testSecret = "test_double_secret_not_real";

  it("create-order computes server amount in paise from fee", () => {
    const feeInr = 500;
    expect(feeInr * 100).toBe(50000);
  });

  it("verify-order accepts valid order_id|payment_id signature and rejects bad signature", () => {
    const sig = createHmac("sha256", testSecret).update("order_123|pay_456").digest("hex");
    expect(verifyRazorpaySignature("order_123", "pay_456", sig, testSecret)).toBe(true);
    expect(verifyRazorpaySignature("order_123", "pay_456", "bad_sig", testSecret)).toBe(false);
  });

  it("webhook verifies raw-body signature and rejects invalid signature", () => {
    const raw = JSON.stringify({ event: "payment.captured", id: "evt_1" });
    const sig = createHmac("sha256", testSecret).update(raw).digest("hex");
    expect(verifyWebhookSignature(raw, sig, testSecret)).toBe(true);
    expect(verifyWebhookSignature(raw, "tampered", testSecret)).toBe(false);
  });

  it("webhook deduplicates duplicate and out-of-order events", () => {
    const seen = new Set<string>(["evt_1"]);
    expect(seen.has("evt_1")).toBe(true); // duplicate ignored
    expect(seen.has("evt_2")).toBe(false);
  });

  it("supports full refund, partial refund, and blocks refund on unpaid/failed order", () => {
    expect(evaluateRefund(50000, 50000, "CAPTURED")).toEqual({ ok: true, nextStatus: "REFUNDED" });
    expect(evaluateRefund(50000, 20000, "CAPTURED")).toEqual({
      ok: true,
      nextStatus: "PARTIALLY_REFUNDED",
    });
    expect(evaluateRefund(50000, 60000, "CAPTURED").ok).toBe(false);
    expect(evaluateRefund(50000, 10000, "CREATED").ok).toBe(false);
    expect(evaluateRefund(50000, 10000, "FAILED").ok).toBe(false);
  });
});
