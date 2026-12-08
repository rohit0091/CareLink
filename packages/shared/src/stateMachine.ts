export const ROLES = [
  "patient",
  "doctor",
  "clinic_admin",
  "platform_admin",
] as const;

export type Role = (typeof ROLES)[number];

export const APPOINTMENT_STATUSES = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "REJECTED",
  "CANCELLED_BY_PATIENT",
  "CANCELLED_BY_CLINIC",
  "COMPLETED",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export type AppointmentAction = "confirm" | "reject" | "cancel" | "complete";

export interface TransitionRule {
  from: AppointmentStatus[];
  to: AppointmentStatus;
  allowedRoles: Role[];
  requiresReason?: boolean;
  releasesSlot: boolean;
}

export const APPOINTMENT_TRANSITIONS: Record<AppointmentAction, TransitionRule> = {
  confirm: {
    from: ["PENDING_CONFIRMATION"],
    to: "CONFIRMED",
    allowedRoles: ["doctor", "clinic_admin"],
    releasesSlot: false,
  },
  reject: {
    from: ["PENDING_CONFIRMATION"],
    to: "REJECTED",
    allowedRoles: ["doctor", "clinic_admin"],
    requiresReason: true,
    releasesSlot: true,
  },
  cancel: {
    from: ["PENDING_CONFIRMATION", "CONFIRMED"],
    to: "CANCELLED_BY_PATIENT", // overridden to CANCELLED_BY_CLINIC for doctor/clinic_admin
    allowedRoles: ["patient", "doctor", "clinic_admin"],
    releasesSlot: true,
  },
  complete: {
    from: ["CONFIRMED"],
    to: "COMPLETED",
    allowedRoles: ["doctor"],
    releasesSlot: false,
  },
};

export interface TransitionResult {
  ok: true;
  nextStatus: AppointmentStatus;
  releasesSlot: boolean;
}

export interface TransitionError {
  ok: false;
  code: "INVALID_TRANSITION" | "FORBIDDEN" | "VALIDATION_FAILED";
  message: string;
}

export function evaluateAppointmentTransition(params: {
  currentStatus: AppointmentStatus;
  action: AppointmentAction;
  actorRole: Role;
  reason?: string;
}): TransitionResult | TransitionError {
  const rule = APPOINTMENT_TRANSITIONS[params.action];
  if (!rule) {
    return {
      ok: false,
      code: "INVALID_TRANSITION",
      message: `Unknown action: ${String(params.action)}`,
    };
  }

  if (!rule.allowedRoles.includes(params.actorRole)) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: `Role ${params.actorRole} cannot perform ${params.action}`,
    };
  }

  if (!rule.from.includes(params.currentStatus)) {
    return {
      ok: false,
      code: "INVALID_TRANSITION",
      message: `Cannot ${params.action} appointment in status ${params.currentStatus}`,
    };
  }

  if (rule.requiresReason && (!params.reason || params.reason.trim().length === 0)) {
    return {
      ok: false,
      code: "VALIDATION_FAILED",
      message: `Reason is required for ${params.action}`,
    };
  }

  let nextStatus = rule.to;
  if (params.action === "cancel") {
    nextStatus =
      params.actorRole === "patient" ? "CANCELLED_BY_PATIENT" : "CANCELLED_BY_CLINIC";
  }

  return {
    ok: true,
    nextStatus,
    releasesSlot: rule.releasesSlot,
  };
}
