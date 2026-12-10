"use client";

import React, { useMemo, useState } from "react";
import {
  Button,
  CalendarIcon,
  Card,
  CardHeader,
  CheckCircleIcon,
  ClockIcon,
  EmptyState,
  Input,
  Modal,
  PlusIcon,
  SearchIcon,
  Select,
  StatCard,
  StatusBadge,
  StatusBreakdownChart,
  Tabs,
  XIcon,
} from "@/components/ui";
import {
  formatIstDateTime,
  type Appointment,
  type DashboardTab,
  type UserProfile,
} from "./types";

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

interface ScheduleWindow {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export function ClinicalWorkspace({
  tab,
  profile,
  appointments,
  actionBusyId,
  onAction,
  onSelectAppointment,
  onSaveSchedule,
}: {
  tab: DashboardTab;
  profile: UserProfile;
  appointments: Appointment[];
  actionBusyId: string | null;
  onAction: (
    apptId: string,
    action: "confirm" | "reject" | "cancel" | "complete",
    reason?: string
  ) => Promise<void>;
  onSelectAppointment: (appt: Appointment) => void;
  onSaveSchedule: (
    clinicId: string,
    slotMinutes: number,
    windows: ScheduleWindow[]
  ) => Promise<void>;
}) {
  const [filter, setFilter] = useState<
    "all" | "pending" | "confirmed" | "completed" | "closed"
  >("all");
  const [search, setSearch] = useState("");
  const [rejectTarget, setRejectTarget] = useState<Appointment | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);

  // Doctor schedule state
  const [clinicId, setClinicId] = useState(profile.clinicIds[0] ?? "");
  const [slotMinutes, setSlotMinutes] = useState(30);
  const [windows, setWindows] = useState<ScheduleWindow[]>([
    { dayOfWeek: 1, startTime: "09:00", endTime: "13:00" },
    { dayOfWeek: 3, startTime: "09:00", endTime: "13:00" },
    { dayOfWeek: 5, startTime: "14:00", endTime: "18:00" },
  ]);
  const [scheduleSaving, setScheduleSaving] = useState(false);

  const counts = useMemo(() => {
    const pending = appointments.filter(
      (a) => a.status === "PENDING_CONFIRMATION"
    ).length;
    const confirmed = appointments.filter(
      (a) => a.status === "CONFIRMED"
    ).length;
    const completed = appointments.filter(
      (a) => a.status === "COMPLETED"
    ).length;
    const closed = appointments.filter((a) =>
      ["REJECTED", "CANCELLED_BY_PATIENT", "CANCELLED_BY_CLINIC"].includes(
        a.status
      )
    ).length;
    return { pending, confirmed, completed, closed };
  }, [appointments]);

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (filter === "pending" && a.status !== "PENDING_CONFIRMATION")
        return false;
      if (filter === "confirmed" && a.status !== "CONFIRMED") return false;
      if (filter === "completed" && a.status !== "COMPLETED") return false;
      if (
        filter === "closed" &&
        !["REJECTED", "CANCELLED_BY_PATIENT", "CANCELLED_BY_CLINIC"].includes(
          a.status
        )
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (a.patientEmail ?? "").toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        a.clinicId.toLowerCase().includes(q)
      );
    });
  }, [appointments, filter, search]);

  async function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!clinicId) return;
    setScheduleSaving(true);
    try {
      await onSaveSchedule(clinicId, slotMinutes, windows);
    } finally {
      setScheduleSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Queue"
          value={appointments.length}
          hint={
            profile.role === "doctor"
              ? "Assigned to your roster"
              : "Scoped to your clinic"
          }
          tone="teal"
          icon={<CalendarIcon className="h-5 w-5" />}
        />
        <StatCard
          label="Needs Action"
          value={counts.pending}
          hint="Pending confirmation"
          tone="amber"
          icon={<ClockIcon className="h-5 w-5" />}
        />
        <StatCard
          label="Confirmed"
          value={counts.confirmed}
          hint="Ready for visit"
          tone="emerald"
          icon={<CheckCircleIcon className="h-5 w-5" />}
        />
        <StatCard
          label="Completed"
          value={counts.completed}
          hint="Finished consultations"
          tone="blue"
          icon={<CheckCircleIcon className="h-5 w-5" />}
        />
      </div>

      {tab === "schedule" && profile.role === "doctor" ? (
        <Card>
          <CardHeader
            title="Consultation Schedule Configuration"
            subtitle="Configure weekly IST consultation windows and slot duration for your affiliated clinic."
            icon={<ClockIcon className="h-4 w-4" />}
          />
          <form onSubmit={handleSaveSchedule} className="p-6 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {profile.clinicIds.length > 0 ? (
                <Select
                  label="Clinic"
                  value={clinicId}
                  onChange={(e) => setClinicId(e.target.value)}
                >
                  {profile.clinicIds.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  label="Clinic ID"
                  required
                  value={clinicId}
                  onChange={(e) => setClinicId(e.target.value)}
                  placeholder="clinic-alpha"
                />
              )}
              <Select
                label="Slot Duration"
                value={String(slotMinutes)}
                onChange={(e) => setSlotMinutes(Number(e.target.value))}
              >
                {[15, 20, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} minutes
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Weekly Windows (IST)
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setWindows((prev) => [
                      ...prev,
                      { dayOfWeek: 2, startTime: "10:00", endTime: "13:00" },
                    ])
                  }
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  Add Window
                </Button>
              </div>

              {windows.map((w, idx) => (
                <div
                  key={`${w.dayOfWeek}-${idx}`}
                  className="grid items-end gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 sm:grid-cols-12"
                >
                  <div className="sm:col-span-4">
                    <Select
                      label="Day"
                      value={String(w.dayOfWeek)}
                      onChange={(e) =>
                        setWindows((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, dayOfWeek: Number(e.target.value) }
                              : item
                          )
                        )
                      }
                    >
                      {DAY_NAMES.map((name, dayIdx) => (
                        <option key={name} value={dayIdx}>
                          {name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      label="Start"
                      type="time"
                      value={w.startTime}
                      onChange={(e) =>
                        setWindows((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, startTime: e.target.value } : item
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Input
                      label="End"
                      type="time"
                      value={w.endTime}
                      onChange={(e) =>
                        setWindows((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, endTime: e.target.value } : item
                          )
                        )
                      }
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Remove window"
                      onClick={() =>
                        setWindows((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <XIcon className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" loading={scheduleSaving}>
                Publish Schedule
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <>
          <Card className="p-5">
            <StatusBreakdownChart
              title="Clinical Queue Distribution"
              segments={[
                { label: "Pending", value: counts.pending, color: "#F59E0B" },
                { label: "Confirmed", value: counts.confirmed, color: "#10B981" },
                { label: "Completed", value: counts.completed, color: "#2563EB" },
                { label: "Closed", value: counts.closed, color: "#EF4444" },
              ]}
            />
          </Card>

          <Card className="overflow-hidden">
            <CardHeader
              title={
                profile.role === "doctor"
                  ? "Doctor Inbox & Appointments"
                  : "Clinic Appointments Queue"
              }
              subtitle="Confirm requests, reject with reason, mark consultations complete, or cancel."
              icon={<CalendarIcon className="h-4 w-4" />}
              action={
                <Tabs
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { id: "all", label: "All", count: appointments.length },
                    { id: "pending", label: "Pending", count: counts.pending },
                    { id: "confirmed", label: "Confirmed", count: counts.confirmed },
                    { id: "completed", label: "Completed", count: counts.completed },
                    { id: "closed", label: "Closed", count: counts.closed },
                  ]}
                />
              }
            />

            <div className="border-b border-slate-200/70 dark:border-slate-800 px-5 py-3">
              <div className="max-w-sm">
                <Input
                  aria-label="Search appointments"
                  leadingIcon={<SearchIcon className="h-4 w-4" />}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by patient email, ID, or clinic..."
                />
              </div>
            </div>

            {filteredAppointments.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<CalendarIcon className="h-5 w-5" />}
                  title="No appointments match this filter"
                  description="Try switching status tabs or clearing the search box."
                />
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Patient</th>
                        <th className="px-5 py-3 font-semibold">Scheduled (IST)</th>
                        <th className="px-5 py-3 font-semibold">Clinic</th>
                        <th className="px-5 py-3 font-semibold">Status</th>
                        <th className="px-5 py-3 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                      {filteredAppointments.map((a) => {
                        const busy = actionBusyId === a.id;
                        return (
                          <tr
                            key={a.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-900/40 transition"
                          >
                            <td className="px-5 py-3.5">
                              <button
                                type="button"
                                onClick={() => onSelectAppointment(a)}
                                className="text-left font-medium text-slate-900 dark:text-slate-100 hover:text-[#0E7C86] dark:hover:text-teal-300"
                              >
                                {a.patientEmail ?? a.id}
                              </button>
                              {a.notes && (
                                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                                  {a.notes}
                                </p>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-slate-700 dark:text-slate-300">
                              {formatIstDateTime(a.startUtc)}
                            </td>
                            <td className="px-5 py-3.5 text-slate-600 dark:text-slate-400">
                              {a.clinicId}
                            </td>
                            <td className="px-5 py-3.5">
                              <StatusBadge status={a.status} />
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {a.status === "PENDING_CONFIRMATION" && (
                                  <>
                                    <Button
                                      size="sm"
                                      loading={busy}
                                      onClick={() => onAction(a.id, "confirm")}
                                    >
                                      Confirm
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="danger"
                                      disabled={busy}
                                      onClick={() => setRejectTarget(a)}
                                    >
                                      Reject
                                    </Button>
                                  </>
                                )}
                                {a.status === "CONFIRMED" &&
                                  profile.role === "doctor" && (
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      loading={busy}
                                      onClick={() => onAction(a.id, "complete")}
                                    >
                                      Complete
                                    </Button>
                                  )}
                                {["PENDING_CONFIRMATION", "CONFIRMED"].includes(
                                  a.status
                                ) && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() => setCancelTarget(a)}
                                  >
                                    Cancel
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => onSelectAppointment(a)}
                                >
                                  Details
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile card list */}
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800 md:hidden">
                  {filteredAppointments.map((a) => {
                    const busy = actionBusyId === a.id;
                    return (
                      <div key={a.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {a.patientEmail ?? a.id}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {formatIstDateTime(a.startUtc)} · {a.clinicId}
                            </p>
                          </div>
                          <StatusBadge status={a.status} />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {a.status === "PENDING_CONFIRMATION" && (
                            <>
                              <Button
                                size="sm"
                                loading={busy}
                                onClick={() => onAction(a.id, "confirm")}
                              >
                                Confirm
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                disabled={busy}
                                onClick={() => setRejectTarget(a)}
                              >
                                Reject
                              </Button>
                            </>
                          )}
                          {a.status === "CONFIRMED" &&
                            profile.role === "doctor" && (
                              <Button
                                size="sm"
                                variant="secondary"
                                loading={busy}
                                onClick={() => onAction(a.id, "complete")}
                              >
                                Complete
                              </Button>
                            )}
                          {["PENDING_CONFIRMATION", "CONFIRMED"].includes(
                            a.status
                          ) && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => setCancelTarget(a)}
                            >
                              Cancel
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onSelectAppointment(a)}
                          >
                            Details
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </Card>
        </>
      )}

      {/* Reject Reason Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => {
          setRejectTarget(null);
          setRejectReason("");
        }}
        title="Reject Appointment Request"
        subtitle="A reason is required before rejecting this appointment."
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setRejectTarget(null);
                setRejectReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={Boolean(rejectTarget && actionBusyId === rejectTarget.id)}
              disabled={!rejectReason.trim()}
              onClick={async () => {
                if (!rejectTarget) return;
                await onAction(rejectTarget.id, "reject", rejectReason.trim());
                setRejectTarget(null);
                setRejectReason("");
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
          placeholder="e.g. Clinic schedule conflict — please choose an afternoon slot"
        />
      </Modal>

      {/* Cancel Confirmation Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Appointment?"
        subtitle="Cancelling releases the slot back to availability."
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelTarget(null)}>
              Keep Appointment
            </Button>
            <Button
              variant="danger"
              loading={Boolean(cancelTarget && actionBusyId === cancelTarget.id)}
              onClick={async () => {
                if (!cancelTarget) return;
                await onAction(cancelTarget.id, "cancel");
                setCancelTarget(null);
              }}
            >
              Confirm Cancellation
            </Button>
          </>
        }
      >
        {cancelTarget && (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Cancel appointment for{" "}
            <span className="font-semibold text-slate-900 dark:text-white">
              {cancelTarget.patientEmail ?? cancelTarget.id}
            </span>{" "}
            on {formatIstDateTime(cancelTarget.startUtc)}?
          </p>
        )}
      </Modal>
    </div>
  );
}
