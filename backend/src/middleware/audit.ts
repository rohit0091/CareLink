import { randomUUID } from "node:crypto";

export interface AuditEntry {
  PK: string;
  SK: string;
  actorSub: string;
  action: string;
  resourceId: string;
  clinicId?: string;
  timestamp: string;
}

export function buildAuditItem(
  actorSub: string,
  action: string,
  resourceId: string,
  clinicId?: string
): AuditEntry {
  const now = new Date().toISOString();
  return {
    PK: `AUD#${now.slice(0, 10)}`,
    SK: `${now}#${randomUUID()}`,
    actorSub,
    action,
    resourceId,
    ...(clinicId ? { clinicId } : {}),
    timestamp: now,
  };
}
