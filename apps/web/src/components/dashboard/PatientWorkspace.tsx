"use client";

import React, { useMemo, useState } from "react";
import {
  Avatar,
  Badge,
  Button,
  CalendarIcon,
  Card,
  CardHeader,
  CheckCircleIcon,
  ClockIcon,
  EmptyState,
  InfoIcon,
  Input,
  MapPinIcon,
  Modal,
  SearchIcon,
  Select,
  StatusBadge,
  StatusBreakdownChart,
  StethoscopeIcon,
  Tabs,
  Textarea,
} from "@/components/ui";
import {
  formatIstDateTime,
  type Appointment,
  type Clinic,
  type DashboardTab,
  type Doctor,
  type Slot,
} from "./types";
import { StatCard } from "@/components/primitives";

const SPECIALIZATIONS = ["", "General Medicine", "Dermatology", "Pediatrics"];

export function PatientWorkspace({
  tab,
  doctors,
  clinics,
  specFilter,
  selectedDoctor,
  selectedDate,
  slots,
  slotsLoading,
  appointments,
  bookingBusy,
  actionBusyId,
  onSearchDoctors,
  onLoadAvailability,
  onBookSlot,
  onCancelAppointment,
  onSelectAppointment,
  onTabChange,
}: {
  tab: DashboardTab;
  doctors: Doctor[];
  clinics: Clinic[];
  specFilter: string;
  selectedDoctor: Doctor | null;
  selectedDate: string;
  slots: Slot[];
  slotsLoading: boolean;
  appointments: Appointment[];
  bookingBusy: boolean;
  actionBusyId: string | null;
  onSearchDoctors: (spec: string) => Promise<void>;
  onLoadAvailability: (doc: Doctor, dateStr: string) => Promise<void>;
  onBookSlot: (startUtc: string, notes?: string) => Promise<boolean>;
  onCancelAppointment: (apptId: string) => Promise<void>;
  onSelectAppointment: (appt: Appointment) => void;
  onTabChange: (tab: DashboardTab) => void;
}) {
  const [query, setQuery] = useState("");
  const [clinicFilter, setClinicFilter] = useState("");
  const [pickedSlot, setPickedSlot] = useState<Slot | null>(null);
  const [notes, setNotes] = useState("");
  const [lastBooked, setLastBooked] = useState<{
    doctorName: string;
    localTime: string;
    date: string;
  } | null>(null);
  const [apptFilter, setApptFilter] = useState<
    "all" | "pending" | "confirmed" | "completed" | "closed"
  >("all");
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);

  const quickDates = useMemo(() => {
    const base = Date.now();
    return [1, 2, 3].map((offset) => {
      const d = new Date(base + offset * 86400 * 1000);
      const value = d.toISOString().slice(0, 10);
      const label =
        offset === 1
          ? "Tomorrow"
          : d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
      return { value, label };
    });
  }, []);

  const filteredDoctors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return doctors.filter((doc) => {
      if (clinicFilter && doc.clinicId !== clinicFilter) return false;
      if (!q) return true;
      return (
        doc.fullName.toLowerCase().includes(q) ||
        doc.specialization.toLowerCase().includes(q) ||
        doc.city.toLowerCase().includes(q)
      );
    });
  }, [doctors, clinicFilter, query]);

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
    return appointments.filter((a) => {
      if (apptFilter === "pending") return a.status === "PENDING_CONFIRMATION";
      if (apptFilter === "confirmed") return a.status === "CONFIRMED";
      if (apptFilter === "completed") return a.status === "COMPLETED";
      if (apptFilter === "closed")
        return ["REJECTED", "CANCELLED_BY_PATIENT", "CANCELLED_BY_CLINIC"].includes(
          a.status
        );
      return true;
    });
  }, [appointments, apptFilter]);

  async function handleConfirmBooking() {
    if (!selectedDoctor || !pickedSlot) return;
    const ok = await onBookSlot(pickedSlot.startUtc, notes.trim() || undefined);
    if (ok) {
      setLastBooked({
        doctorName: selectedDoctor.fullName,
        localTime: pickedSlot.localTime,
        date: selectedDate,
      });
      setPickedSlot(null);
      setNotes("");
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Overview */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Bookings"
          value={appointments.length}
          hint="Across all clinics"
          tone="teal"
          icon={<CalendarIcon className="h-5 w-5" />}
        />
        <StatCard
          label="Confirmed Visits"
          value={counts.confirmed}
          hint="Ready for consultation"
          tone="emerald"
          icon={<CheckCircleIcon className="h-5 w-5" />}
        />
        <StatCard
          label="Pending Review"
          value={counts.pending}
          hint="Awaiting clinic confirmation"
          tone="amber"
          icon={<ClockIcon className="h-5 w-5" />}
        />
        <StatCard
          label="Doctors Available"
          value={doctors.length}
          hint="Verified specialists"
          tone="blue"
          icon={<StethoscopeIcon className="h-5 w-5" />}
        />
      </div>

      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Doctor Search + Cards */}
          <Card className="lg:col-span-7 overflow-hidden">
            <CardHeader
              title="1. Find a Specialist"
              subtitle="Filter by specialty, clinic, or search by doctor name and city."
              icon={<StethoscopeIcon className="h-4 w-4" />}
            />
            <div className="p-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <Input
                    aria-label="Search doctors"
                    leadingIcon={<SearchIcon className="h-4 w-4" />}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search doctor, city, or specialty..."
                  />
                </div>
                <div className="sm:col-span-5">
                  <Select
                    aria-label="Filter by clinic"
                    value={clinicFilter}
                    onChange={(e) => setClinicFilter(e.target.value)}
                  >
                    <option value="">All Clinics</option>
                    {clinics.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.city})
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {/* Specialization filter pills */}
              <div className="flex flex-wrap gap-2">
                {SPECIALIZATIONS.map((spec) => {
                  const active = specFilter === spec;
                  return (
                    <button
                      key={spec || "all"}
                      type="button"
                      onClick={() => {
                        setPickedSlot(null);
                        onSearchDoctors(spec);
                      }}
                      className={`min-h-[36px] rounded-full border px-3.5 py-1 text-xs font-semibold transition ${
                        active
                          ? "border-transparent bg-gradient-to-r from-[#0E7C86] to-[#2563EB] text-white shadow-sm"
                          : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      {spec || "All Specialties"}
                    </button>
                  );
                })}
              </div>

              {/* Doctor Cards */}
              {filteredDoctors.length === 0 ? (
                <EmptyState
                  icon={<StethoscopeIcon className="h-5 w-5" />}
                  title="No matching doctors"
                  description="Try clearing your search text or selecting another specialization."
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setQuery("");
                        setClinicFilter("");
                        onSearchDoctors("");
                      }}
                    >
                      Reset Filters
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {filteredDoctors.map((doc) => {
                    const isSelected = selectedDoctor?.id === doc.id;
                    return (
                      <div
                        key={doc.id}
                        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 transition ${
                          isSelected
                            ? "border-[#0E7C86] bg-teal-50/50 dark:border-teal-400 dark:bg-teal-950/30 shadow-sm"
                            : "border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/40 hover:border-teal-400/60"
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <Avatar name={doc.fullName} size="md" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                                {doc.fullName}
                              </p>
                              {doc.autoConfirm && (
                                <Badge variant="mint">Instant Confirm</Badge>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-medium text-[#0E7C86] dark:text-teal-300">
                                {doc.specialization}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MapPinIcon className="h-3.5 w-3.5" />
                                {doc.city}
                              </span>
                              <span className="font-semibold text-slate-700 dark:text-slate-200">
                                ₹{doc.feeInr}
                              </span>
                            </div>
                          </div>
                        </div>

                        <Button
                          size="sm"
                          variant={isSelected ? "secondary" : "primary"}
                          onClick={() => {
                            setPickedSlot(null);
                            setLastBooked(null);
                            onLoadAvailability(doc, selectedDate);
                          }}
                        >
                          {isSelected ? "Selected" : "View Slots"}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>

          {/* Right: Multi-step Slot Booking */}
          <div className="lg:col-span-5 space-y-6">
            <Card glass className="overflow-hidden">
              <CardHeader
                title="2. Choose Date & Time Slot"
                subtitle={
                  selectedDoctor
                    ? `Booking with ${selectedDoctor.fullName} · ${selectedDoctor.clinicId}`
                    : "Select a doctor on the left to inspect live IST slots."
                }
                icon={<ClockIcon className="h-4 w-4" />}
              />

              <div className="p-5 space-y-4">
                {lastBooked && (
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/90 dark:bg-emerald-950/50 p-4 text-xs">
                    <div className="flex items-start gap-2.5">
                      <CheckCircleIcon className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                      <div>
                        <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                          Slot reserved with {lastBooked.doctorName}
                        </p>
                        <p className="mt-0.5 text-emerald-700 dark:text-emerald-300">
                          {lastBooked.date} at {lastBooked.localTime} IST.{" "}
                          <button
                            type="button"
                            onClick={() => onTabChange("appointments")}
                            className="font-semibold underline"
                          >
                            View in My Appointments
                          </button>
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {!selectedDoctor ? (
                  <EmptyState
                    icon={<CalendarIcon className="h-5 w-5" />}
                    title="No doctor selected yet"
                    description="Pick a specialist from the directory to view their real-time IST slot availability."
                  />
                ) : (
                  <>
                    {/* Date controls */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {quickDates.map((d) => (
                          <button
                            key={d.value}
                            type="button"
                            onClick={() => {
                              setPickedSlot(null);
                              onLoadAvailability(selectedDoctor, d.value);
                            }}
                            className={`min-h-[34px] rounded-xl border px-3 py-1 text-xs font-semibold transition ${
                              selectedDate === d.value
                                ? "border-[#0E7C86] bg-teal-50 text-[#0E7C86] dark:border-teal-400 dark:bg-teal-950/60 dark:text-teal-200"
                                : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                            }`}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                      <Input
                        label="Consultation Date"
                        type="date"
                        value={selectedDate}
                        onChange={(e) => {
                          setPickedSlot(null);
                          onLoadAvailability(selectedDoctor, e.target.value);
                        }}
                      />
                    </div>

                    {/* Slot legend */}
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded border border-[#0E7C86] bg-white dark:bg-slate-900" />
                        Available
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded bg-gradient-to-r from-[#0E7C86] to-[#2563EB]" />
                        Selected
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded bg-slate-200 dark:bg-slate-800" />
                        Booked
                      </span>
                    </div>

                    {/* Slot chips */}
                    {slotsLoading ? (
                      <div className="grid grid-cols-3 gap-2">
                        {[1, 2, 3, 4, 5, 6].map((i) => (
                          <div
                            key={i}
                            className="h-11 animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800"
                          />
                        ))}
                      </div>
                    ) : slots.length === 0 ? (
                      <EmptyState
                        icon={<ClockIcon className="h-5 w-5" />}
                        title="No schedule on this date"
                        description="This doctor has no active consultation windows on the chosen day. Try another date."
                      />
                    ) : (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {slots.map((s) => {
                          const isPicked = pickedSlot?.startUtc === s.startUtc;
                          return (
                            <button
                              key={s.startUtc}
                              type="button"
                              disabled={!s.available || bookingBusy}
                              onClick={() => setPickedSlot(s)}
                              className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                                !s.available
                                  ? "cursor-not-allowed border-slate-200/70 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 text-slate-400 line-through"
                                  : isPicked
                                  ? "border-transparent bg-gradient-to-r from-[#0E7C86] to-[#2563EB] text-white shadow-md shadow-teal-700/20"
                                  : "border-teal-500/40 bg-white/90 dark:bg-slate-900/80 text-teal-800 dark:text-teal-200 hover:border-[#0E7C86] hover:bg-teal-50/70 dark:hover:bg-teal-950/40"
                              }`}
                            >
                              {s.localTime} IST
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Step 3: Notes + Confirm */}
                    {pickedSlot && (
                      <div className="space-y-3 rounded-2xl border border-teal-200/80 dark:border-teal-800/70 bg-teal-50/50 dark:bg-teal-950/30 p-4 animate-fade-up">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            Selected: {selectedDate} · {pickedSlot.localTime} IST
                          </span>
                          <span className="font-bold text-[#0E7C86] dark:text-teal-300">
                            ₹{selectedDoctor.feeInr}
                          </span>
                        </div>
                        <Textarea
                          label="Reason for Visit (Optional)"
                          maxLength={500}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Brief symptoms or follow-up context for the doctor..."
                        />
                        <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <InfoIcon className="h-3.5 w-3.5 shrink-0 mt-0.5 text-teal-600 dark:text-teal-400" />
                          <span>
                            Online payment: Not implemented in this demo (pay at clinic).
                          </span>
                        </div>
                        <Button
                          className="w-full"
                          loading={bookingBusy}
                          onClick={handleConfirmBooking}
                        >
                          Confirm Appointment Booking
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </Card>

            {/* Quick recent appointments summary */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Recent Appointments
                </h3>
                <button
                  type="button"
                  onClick={() => onTabChange("appointments")}
                  className="text-xs font-semibold text-[#0E7C86] dark:text-teal-300 hover:underline"
                >
                  View all ({appointments.length})
                </button>
              </div>
              {appointments.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No appointments booked yet. Select a doctor above to reserve your first slot.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {appointments.slice(0, 3).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onSelectAppointment(a)}
                      className="w-full text-left flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3 hover:bg-slate-50 dark:hover:bg-slate-900/60 transition"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {formatIstDateTime(a.startUtc)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {a.clinicId} · ₹{a.feeInr}
                        </p>
                      </div>
                      <StatusBadge status={a.status} />
                    </button>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === "appointments" && (
        <div className="space-y-6">
          <Card className="p-5">
            <StatusBreakdownChart
              title="Appointment Lifecycle Breakdown"
              segments={[
                { label: "Pending", value: counts.pending, color: "#F59E0B" },
                { label: "Confirmed", value: counts.confirmed, color: "#10B981" },
                { label: "Completed", value: counts.completed, color: "#2563EB" },
                { label: "Cancelled / Rejected", value: counts.closed, color: "#EF4444" },
              ]}
            />
          </Card>

          <Card className="overflow-hidden">
            <CardHeader
              title="My Appointments"
              subtitle="Click any appointment to view full clinical details or cancel an upcoming visit."
              icon={<CalendarIcon className="h-4 w-4" />}
              action={
                <Tabs
                  value={apptFilter}
                  onChange={setApptFilter}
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

            {filteredAppointments.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<CalendarIcon className="h-5 w-5" />}
                  title="No appointments in this view"
                  description="Book a specialist from the Overview tab or switch filter tabs."
                  action={
                    <Button size="sm" onClick={() => onTabChange("overview")}>
                      Find a Doctor
                    </Button>
                  }
                />
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Date & Time (IST)</th>
                        <th className="px-5 py-3 font-semibold">Clinic</th>
                        <th className="px-5 py-3 font-semibold">Doctor</th>
                        <th className="px-5 py-3 font-semibold">Fee</th>
                        <th className="px-5 py-3 font-semibold">Status</th>
                        <th className="px-5 py-3 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                      {filteredAppointments.map((a) => (
                        <tr
                          key={a.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-900/40 transition"
                        >
                          <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                            {formatIstDateTime(a.startUtc)}
                          </td>
                          <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                            {a.clinicId}
                          </td>
                          <td className="px-5 py-3.5 text-xs font-mono text-slate-500 dark:text-slate-400">
                            {a.doctorId}
                          </td>
                          <td className="px-5 py-3.5 font-semibold text-slate-800 dark:text-slate-200">
                            ₹{a.feeInr}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge status={a.status} />
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => onSelectAppointment(a)}
                              >
                                Details
                              </Button>
                              {["PENDING_CONFIRMATION", "CONFIRMED"].includes(a.status) && (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  disabled={actionBusyId === a.id}
                                  onClick={() => setCancelTarget(a)}
                                >
                                  Cancel
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile card list */}
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800 md:hidden">
                  {filteredAppointments.map((a) => (
                    <div key={a.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {formatIstDateTime(a.startUtc)}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {a.clinicId} · ₹{a.feeInr}
                          </p>
                        </div>
                        <StatusBadge status={a.status} />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => onSelectAppointment(a)}
                        >
                          View Details
                        </Button>
                        {["PENDING_CONFIRMATION", "CONFIRMED"].includes(a.status) && (
                          <Button
                            size="sm"
                            variant="danger"
                            className="flex-1"
                            disabled={actionBusyId === a.id}
                            onClick={() => setCancelTarget(a)}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Appointment?"
        subtitle="Cancelling releases your reserved time slot immediately."
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelTarget(null)}>
              Keep Slot
            </Button>
            <Button
              variant="danger"
              loading={Boolean(cancelTarget && actionBusyId === cancelTarget.id)}
              onClick={async () => {
                if (!cancelTarget) return;
                await onCancelAppointment(cancelTarget.id);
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
            Are you sure you want to cancel your visit on{" "}
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatIstDateTime(cancelTarget.startUtc)}
            </span>{" "}
            at <span className="font-semibold">{cancelTarget.clinicId}</span>?
          </p>
        )}
      </Modal>
    </div>
  );
}
