export type UserRole = "patient" | "doctor" | "clinic_admin" | "platform_admin";

export interface UserProfile {
  sub: string;
  email: string;
  role: UserRole;
  clinicIds: string[];
  fullName: string;
  phone?: string;
}

export interface Doctor {
  id: string;
  fullName: string;
  specialization: string;
  city: string;
  clinicId: string;
  feeInr: number;
  autoConfirm: boolean;
}

export interface Slot {
  startUtc: string;
  localTime: string;
  available: boolean;
}

export interface Appointment {
  id: string;
  doctorId: string;
  clinicId: string;
  patientEmail?: string;
  patientSub?: string;
  startUtc: string;
  status: string;
  feeInr: number;
  notes?: string;
  actionReason?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Clinic {
  id: string;
  name: string;
  city: string;
  address: string;
  timezone?: string;
  createdAt?: string;
}

export interface NotificationItem {
  id: string;
  event: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface AdminMetrics {
  dailyCounts?: Array<{ date: string; count: number }> | Record<string, number>;
  statusCounts?: Record<string, number>;
}

export interface AuditItem {
  id?: string;
  action?: string;
  actorSub?: string;
  targetId?: string;
  clinicId?: string;
  createdAt?: string;
}

export type DashboardTab =
  | "overview"
  | "appointments"
  | "schedule"
  | "clinics"
  | "analytics"
  | "profile";

export function formatIstDateTime(isoUtc: string): string {
  try {
    return new Date(isoUtc).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return isoUtc;
  }
}
