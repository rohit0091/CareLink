import { z } from "zod";
import { APPOINTMENT_STATUSES, ROLES } from "./stateMachine.js";

export const RoleSchema = z.enum(ROLES);
export const AppointmentStatusSchema = z.enum(APPOINTMENT_STATUSES);

export const UpdateMeSchema = z
  .object({
    fullName: z.string().trim().min(1).max(120).optional(),
    phone: z.string().trim().min(6).max(20).optional(),
  })
  .strict();

export const CreateClinicSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    city: z.string().trim().min(2).max(80),
    address: z.string().trim().min(5).max(300),
    timezone: z.string().trim().min(3).max(60).default("Asia/Kolkata"),
  })
  .strict();

export const ScheduleWindowSchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6), // 0 = Sunday, 6 = Saturday
    startTime: z.string().regex(/^\d{2}:\d{2}$/, "Expected HH:MM"),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, "Expected HH:MM"),
  })
  .strict();

export const UpdateScheduleSchema = z
  .object({
    slotMinutes: z.number().int().min(10).max(120).default(30),
    windows: z.array(ScheduleWindowSchema).max(21),
  })
  .strict();

export const CreateAppointmentSchema = z
  .object({
    doctorId: z.string().trim().min(1).max(80),
    clinicId: z.string().trim().min(1).max(80),
    startUtc: z.string().datetime({ offset: true }),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export const AppointmentActionBodySchema = z
  .object({
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export type UpdateMeInput = z.infer<typeof UpdateMeSchema>;
export type CreateClinicInput = z.infer<typeof CreateClinicSchema>;
export type UpdateScheduleInput = z.infer<typeof UpdateScheduleSchema>;
export type CreateAppointmentInput = z.infer<typeof CreateAppointmentSchema>;
export type AppointmentActionBody = z.infer<typeof AppointmentActionBodySchema>;

export const EMERGENCY_NOTICE =
  "In an emergency, call your local emergency number. CareLink is not an emergency service.";
