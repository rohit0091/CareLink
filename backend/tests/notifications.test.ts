import { describe, expect, it } from "vitest";
import { buildNotificationItem } from "../src/handlers/notifications.js";

describe("notifications (no PHI)", () => {
  it("builds generic non-PHI notification items", () => {
    const item = buildNotificationItem("user-1", "BOOKING_CONFIRMED");
    expect(item.PK).toBe("USER#user-1");
    expect(item.read).toBe(false);
    expect(item.message).toBe("Your appointment has been confirmed.");
  });
});
