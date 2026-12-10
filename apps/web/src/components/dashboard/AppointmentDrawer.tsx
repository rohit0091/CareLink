"use client";

import React, { useState } from "react";
import {
  Avatar,
  Button,
  Card,
  CardHeader,
  Drawer,
  Input,
  Modal,
  RoleBadge,
  StatusBadge,
  UserIcon,
} from "@/components/ui";
import {
  formatIstDateTime,
  type Appointment,
  type UserProfile,
} from "./types";

export function AppointmentDetailDrawer({
  appointment,
  role,
  onClose,
  onAction,
  actionBusyId,
}: {
  appointment: Appointment | null;
  role: UserProfile["role"];
  onClose: () => void;
  onAction: (
    apptId: string,
    action: "confirm" | "reject" | "cancel" | "complete",
    reason?: string
  ) => Promise<void>;
  actionBusyId: string | null;
}) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  if (!appointment) return null;

  const isBusy = actionBusyId === appointment.id;
  const canManage = role === "doctor" || role === "clinic_admin";
  const canCancel =
    role !== "platform_admin" &&
    ["PENDING_CONFIRMATION", "CONFIRMED"].includes(appointment.status);

  return (
    <>
      <Drawer
        open={Boolean(appointment)}
        onClose={onClose}
        title="Appointment Details"
        subtitle={`Reference ID: ${appointment.id}`}
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 p-4">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Current Status
              </p>
              <div className="mt-1.5">
                <StatusBadge status={appointment.status} />
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Consultation Fee
              </p>
              <p className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-white">
                ₹{appointment.feeInr}
              </p>
            </div>
          </div>

          <dl className="divide-y divide-slate-200/70 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#111C33] px-4 text-sm">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Scheduled (IST)</dt>
              <dd className="font-semibold text-right text-slate-900 dark:text-slate-100">
                {formatIstDateTime(appointment.startUtc)}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Clinic ID</dt>
              <dd className="font-medium text-right text-slate-900 dark:text-slate-100">
                {appointment.clinicId}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Doctor ID</dt>
              <dd className="font-medium text-right text-slate-900 dark:text-slate-100 truncate max-w-[200px]">
                {appointment.doctorId}
              </dd>
            </div>
            {appointment.patientEmail && (
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Patient</dt>
                <dd className="font-medium text-right text-slate-900 dark:text-slate-100 truncate max-w-[210px]">
                  {appointment.patientEmail}
                </dd>
              </div>
            )}
            <div className="py-3">
              <dt className="text-slate-500 dark:text-slate-400 mb-1">Visit Notes</dt>
              <dd className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {appointment.notes?.trim()
                  ? appointment.notes
                  : "No additional notes provided."}
              </dd>
            </div>
            {appointment.actionReason && (
              <div className="py-3">
                <dt className="text-slate-500 dark:text-slate-400 mb-1">
                  Clinic / Rejection Note
                </dt>
                <dd className="rounded-xl bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
                  {appointment.actionReason}
                </dd>
              </div>
            )}
          </dl>

          {/* Actions */}
          <div className="space-y-2.5 pt-2">
            {canManage && appointment.status === "PENDING_CONFIRMATION" && (
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  loading={isBusy}
                  onClick={async () => {
                    await onAction(appointment.id, "confirm");
                    onClose();
                  }}
                >
                  Confirm Visit
                </Button>
                <Button
                  variant="danger"
                  disabled={isBusy}
                  onClick={() => setRejectOpen(true)}
                >
                  Reject
                </Button>
              </div>
            )}

            {role === "doctor" && appointment.status === "CONFIRMED" && (
              <Button
                loading={isBusy}
                className="w-full"
                onClick={async () => {
                  await onAction(appointment.id, "complete");
                  onClose();
                }}
              >
                Mark Consultation Completed
              </Button>
            )}

            {canCancel && (
              <Button
                variant="outline"
                disabled={isBusy}
                className="w-full"
                onClick={() => setCancelConfirmOpen(true)}
              >
                Cancel Appointment
              </Button>
            )}
          </div>
        </div>
      </Drawer>

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject Appointment Request"
        subtitle="Provide a clear reason for the patient record."
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectOpen(false)}>
              Back
            </Button>
            <Button
              variant="danger"
              loading={isBusy}
              disabled={!rejectReason.trim()}
              onClick={async () => {
                await onAction(appointment.id, "reject", rejectReason.trim());
                setRejectReason("");
                setRejectOpen(false);
                onClose();
              }}
            >
              Confirm Rejection
            </Button>
          </>
        }
      >
        <Input
          label="Rejection Reason"
          required
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="e.g. Doctor unavailable due to emergency surgery"
        />
      </Modal>

      <Modal
        open={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        title="Cancel Appointment?"
        subtitle="Cancelling immediately releases this time slot back to the clinic schedule."
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelConfirmOpen(false)}>
              Keep Appointment
            </Button>
            <Button
              variant="danger"
              loading={isBusy}
              onClick={async () => {
                await onAction(appointment.id, "cancel");
                setCancelConfirmOpen(false);
                onClose();
              }}
            >
              Yes, Cancel
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Scheduled for{" "}
          <span className="font-semibold text-slate-900 dark:text-white">
            {formatIstDateTime(appointment.startUtc)}
          </span>{" "}
          at clinic <span className="font-semibold">{appointment.clinicId}</span>.
        </p>
      </Modal>
    </>
  );
}

export function ProfileSettingsView({
  profile,
  onSave,
}: {
  profile: UserProfile;
  onSave: (data: { fullName: string; phone?: string }) => Promise<void>;
}) {
  const [fullName, setFullName] = useState(profile.fullName ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    try {
      await onSave({
        fullName: fullName.trim(),
        phone: phone.trim() ? phone.trim() : undefined,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-5 p-6">
        <div className="flex items-center gap-4">
          <Avatar name={profile.fullName || profile.email} size="lg" />
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white truncate">
              {profile.fullName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {profile.email}
            </p>
            <div className="mt-2">
              <RoleBadge role={profile.role} />
            </div>
          </div>
        </div>

        <dl className="mt-6 space-y-3 border-t border-slate-200/70 dark:border-slate-800 pt-4 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500 dark:text-slate-400">Account ID</dt>
            <dd className="font-mono text-slate-700 dark:text-slate-300 truncate max-w-[180px]">
              {profile.sub}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500 dark:text-slate-400">Clinic Scope</dt>
            <dd className="font-semibold text-slate-800 dark:text-slate-200">
              {profile.clinicIds.length > 0
                ? profile.clinicIds.join(", ")
                : "Patient / Global"}
            </dd>
          </div>
        </dl>
      </Card>

      <Card className="lg:col-span-7">
        <CardHeader
          title="Profile & Contact Preferences"
          subtitle="Update your CareLink display name and contact phone."
          icon={<UserIcon className="h-4 w-4" />}
        />
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <Input
            label="Full Name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
          />
          <Input
            label="Phone Number"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            hint="Optional · 6 to 20 characters"
          />
          <Input
            label="Email Address"
            value={profile.email}
            disabled
            hint="Managed by AWS Cognito identity provider."
          />
          <div className="pt-2 flex justify-end">
            <Button type="submit" loading={saving}>
              Save Profile Changes
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
