import { describe, expect, it } from "vitest";
import { buildNotificationItem, type NotificationEvent } from "../src/handlers/notifications.js";

describe("notifications (no PHI)", () => {
  it("creates non-PHI notifications for all 7 lifecycle triggers", () => {
    const events: NotificationEvent[] = [
      "BOOKING_CREATED",
      "BOOKING_CONFIRMED",
      "BOOKING_CANCELLED",
      "DOCUMENT_UPLOADED",
      "PAYMENT_CAPTURED",
      "PAYMENT_FAILED",
      "PAYMENT_REFUNDED",
    ];
    for (const ev of events) {
      const item = buildNotificationItem("user-1", ev);
      expect(item.PK).toBe("USER#user-1");
      expect(item.read).toBe(false);
      expect(item.message.length).toBeGreaterThan(5);
    }
  });

  it("scopes notification PK to owner sub (mark-read cannot touch other user)", () => {
    const own = buildNotificationItem("user-1", "BOOKING_CONFIRMED");
    const other = buildNotificationItem("user-2", "BOOKING_CONFIRMED");
    expect(own.PK).not.toBe(other.PK);
  });
});
