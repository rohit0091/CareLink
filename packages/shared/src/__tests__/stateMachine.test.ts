import { describe, expect, it } from "vitest";
import {
  APPOINTMENT_STATUSES,
  evaluateAppointmentTransition,
  type AppointmentAction,
  type AppointmentStatus,
  type Role,
} from "../stateMachine.js";

describe("evaluateAppointmentTransition", () => {
  it("allows doctor and clinic_admin to confirm PENDING_CONFIRMATION", () => {
    for (const actorRole of ["doctor", "clinic_admin"] as Role[]) {
      const res = evaluateAppointmentTransition({
        currentStatus: "PENDING_CONFIRMATION",
        action: "confirm",
        actorRole,
      });
      expect(res).toEqual({
        ok: true,
        nextStatus: "CONFIRMED",
        releasesSlot: false,
      });
    }
  });

  it("forbids patient and platform_admin from confirming", () => {
    for (const actorRole of ["patient", "platform_admin"] as Role[]) {
      const res = evaluateAppointmentTransition({
        currentStatus: "PENDING_CONFIRMATION",
        action: "confirm",
        actorRole,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.code).toBe("FORBIDDEN");
    }
  });

  it("requires reason for reject and releases slot", () => {
    const missingReason = evaluateAppointmentTransition({
      currentStatus: "PENDING_CONFIRMATION",
      action: "reject",
      actorRole: "doctor",
    });
    expect(missingReason.ok).toBe(false);
    if (!missingReason.ok) expect(missingReason.code).toBe("VALIDATION_FAILED");

    const ok = evaluateAppointmentTransition({
      currentStatus: "PENDING_CONFIRMATION",
      action: "reject",
      actorRole: "clinic_admin",
      reason: "Doctor unavailable",
    });
    expect(ok).toEqual({
      ok: true,
      nextStatus: "REJECTED",
      releasesSlot: true,
    });
  });

  it("maps cancel to CANCELLED_BY_PATIENT for patient and CANCELLED_BY_CLINIC for doctor/clinic_admin", () => {
    for (const currentStatus of ["PENDING_CONFIRMATION", "CONFIRMED"] as AppointmentStatus[]) {
      const pRes = evaluateAppointmentTransition({
        currentStatus,
        action: "cancel",
        actorRole: "patient",
      });
      expect(pRes).toEqual({
        ok: true,
        nextStatus: "CANCELLED_BY_PATIENT",
        releasesSlot: true,
      });

      for (const staffRole of ["doctor", "clinic_admin"] as Role[]) {
        const sRes = evaluateAppointmentTransition({
          currentStatus,
          action: "cancel",
          actorRole: staffRole,
        });
        expect(sRes).toEqual({
          ok: true,
          nextStatus: "CANCELLED_BY_CLINIC",
          releasesSlot: true,
        });
      }
    }
  });

  it("allows only doctor to complete CONFIRMED appointments", () => {
    const ok = evaluateAppointmentTransition({
      currentStatus: "CONFIRMED",
      action: "complete",
      actorRole: "doctor",
    });
    expect(ok).toEqual({
      ok: true,
      nextStatus: "COMPLETED",
      releasesSlot: false,
    });

    const forbidden = evaluateAppointmentTransition({
      currentStatus: "CONFIRMED",
      action: "complete",
      actorRole: "clinic_admin",
    });
    expect(forbidden.ok).toBe(false);
    if (!forbidden.ok) expect(forbidden.code).toBe("FORBIDDEN");
  });

  it("rejects all actions from terminal states", () => {
    const terminal: AppointmentStatus[] = [
      "REJECTED",
      "CANCELLED_BY_PATIENT",
      "CANCELLED_BY_CLINIC",
      "COMPLETED",
    ];
    const actions: AppointmentAction[] = ["confirm", "reject", "cancel", "complete"];
    for (const status of terminal) {
      for (const action of actions) {
        const actorRole: Role = action === "cancel" ? "patient" : "doctor";
        const res = evaluateAppointmentTransition({
          currentStatus: status,
          action,
          actorRole,
          reason: "test",
        });
        expect(res.ok).toBe(false);
        if (!res.ok) expect(res.code).toBe("INVALID_TRANSITION");
      }
    }
    expect(APPOINTMENT_STATUSES.length).toBe(6);
  });
});
