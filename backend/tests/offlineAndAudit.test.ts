import { describe, expect, it } from "vitest";
import { enqueueOfflineAction, flushOfflineQueue } from "../../apps/mobile/src/offlineQueue.js";
import { buildAuditItem } from "../src/middleware/audit.js";

describe("offline mobile queue & audit log", () => {
  it("queues offline actions and auto-syncs when online", async () => {
    let q = enqueueOfflineAction([], {
      id: "act-1",
      path: "/appointments",
      method: "POST",
      body: { doctorId: "d1" },
    });
    q = enqueueOfflineAction(q, {
      id: "act-2",
      path: "/appointments/a1/cancel",
      method: "POST",
    });
    expect(q.length).toBe(2);

    const res = await flushOfflineQueue(q, async (a) => a.id === "act-1");
    expect(res.synced).toBe(1);
    expect(res.remaining.length).toBe(1);
    expect(res.remaining[0].id).toBe("act-2");
  });

  it("builds append-only audit log items without PHI", () => {
    const item = buildAuditItem("doc-1", "APPT_CONFIRMED", "appt-123", "clinic-alpha");
    expect(item.PK).toMatch(/^AUD#\d{4}-\d{2}-\d{2}$/);
    expect(item.actorSub).toBe("doc-1");
    expect(item.action).toBe("APPT_CONFIRMED");
    expect(item.resourceId).toBe("appt-123");
  });
});
