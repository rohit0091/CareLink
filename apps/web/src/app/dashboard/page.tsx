"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface UserProfile {
  sub: string;
  email: string;
  role: "patient" | "doctor" | "clinic_admin" | "platform_admin";
  clinicIds: string[];
  fullName: string;
}

interface Doctor {
  id: string;
  fullName: string;
  specialization: string;
  city: string;
  clinicId: string;
  feeInr: number;
  autoConfirm: boolean;
}

interface Slot {
  startUtc: string;
  localTime: string;
  available: boolean;
}

interface Appointment {
  id: string;
  doctorId: string;
  clinicId: string;
  patientEmail?: string;
  startUtc: string;
  status: string;
  feeInr: number;
  notes?: string;
  actionReason?: string;
}

interface Clinic {
  id: string;
  name: string;
  city: string;
  address: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [me, setMe] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Patient state
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [specFilter, setSpecFilter] = useState("");
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [selectedDate, setSelectedDate] = useState(
    new Date(Date.now() + 86400 * 1000).toISOString().slice(0, 10)
  );
  const [slots, setSlots] = useState<Slot[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  // Platform admin state
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [newClinicName, setNewClinicName] = useState("");
  const [newClinicCity, setNewClinicCity] = useState("Mumbai");
  const [newClinicAddress, setNewClinicAddress] = useState("");

  async function apiFetch(path: string, init?: RequestInit) {
    const res = await fetch(`/api/proxy${path}`, {
      ...init,
      headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    });
    if (res.status === 401) {
      router.push("/");
      throw new Error("Session expired");
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message ?? "Request failed");
    return data;
  }

  async function loadInitial() {
    setLoading(true);
    setError(null);
    try {
      const profile = (await apiFetch("/me")) as UserProfile;
      setMe(profile);

      if (profile.role === "patient") {
        const [docData, apptData] = await Promise.all([
          apiFetch("/doctors"),
          apiFetch("/appointments"),
        ]);
        setDoctors(docData.doctors ?? []);
        setAppointments(apptData.appointments ?? []);
      } else if (profile.role === "doctor" || profile.role === "clinic_admin") {
        const apptData = await apiFetch("/appointments");
        setAppointments(apptData.appointments ?? []);
      } else if (profile.role === "platform_admin") {
        const clinicData = await apiFetch("/admin/clinics");
        setClinics(clinicData.clinics ?? []);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInitial();
    const timer = setInterval(() => {
      loadInitial().catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  async function searchDoctors(spec: string) {
    setSpecFilter(spec);
    const q = spec ? `?specialization=${encodeURIComponent(spec)}` : "";
    const data = await apiFetch(`/doctors${q}`);
    setDoctors(data.doctors ?? []);
  }

  async function loadAvailability(doc: Doctor, dateStr: string) {
    setSelectedDoctor(doc);
    setSelectedDate(dateStr);
    const data = await apiFetch(
      `/doctors/${doc.id}/availability?from=${dateStr}&to=${dateStr}&clinicId=${doc.clinicId}`
    );
    setSlots(data.days?.[0]?.slots ?? []);
  }

  async function bookSlot(startUtc: string) {
    if (!selectedDoctor) return;
    setError(null);
    setStatusMsg(null);
    try {
      const data = await apiFetch("/appointments", {
        method: "POST",
        body: JSON.stringify({
          doctorId: selectedDoctor.id,
          clinicId: selectedDoctor.clinicId,
          startUtc,
        }),
      });
      setStatusMsg(`Appointment booked! Status: ${data.appointment.status}`);
      await loadAvailability(selectedDoctor, selectedDate);
      const apptData = await apiFetch("/appointments");
      setAppointments(apptData.appointments ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Booking failed");
    }
  }

  async function performAction(
    apptId: string,
    action: "confirm" | "reject" | "cancel" | "complete"
  ) {
    setError(null);
    setStatusMsg(null);
    let reason: string | undefined;
    if (action === "reject") {
      reason = window.prompt("Reason for rejection:") ?? "";
      if (!reason.trim()) return;
    }
    try {
      const data = await apiFetch(`/appointments/${apptId}/${action}`, {
        method: "POST",
        body: JSON.stringify(reason ? { reason } : {}),
      });
      setStatusMsg(`Appointment ${data.status}`);
      const apptData = await apiFetch("/appointments");
      setAppointments(apptData.appointments ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Action failed");
    }
  }

  async function createClinic(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/admin/clinics", {
        method: "POST",
        body: JSON.stringify({
          name: newClinicName,
          city: newClinicCity,
          address: newClinicAddress,
        }),
      });
      setNewClinicName("");
      setNewClinicAddress("");
      const clinicData = await apiFetch("/admin/clinics");
      setClinics(clinicData.clinics ?? []);
      setStatusMsg("Clinic created");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create clinic");
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
  }

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-600">Loading CareLink...</div>;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">CareLink</h1>
          <p className="text-sm text-slate-600">
            {me?.fullName} · <span className="font-medium uppercase">{me?.role}</span>
            {me?.clinicIds?.length ? ` · Clinic: ${me.clinicIds.join(", ")}` : ""}
          </p>
        </div>
        <button
          onClick={logout}
          className="min-h-[44px] rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Sign Out
        </button>
      </header>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="mb-4 rounded-lg bg-teal-50 p-3 text-sm text-teal-800">
          {statusMsg}
        </div>
      )}

      {me?.role === "patient" && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-lg font-semibold">Find a Doctor</h2>
            <div className="mb-4 flex flex-wrap gap-2">
              {["", "General Medicine", "Dermatology", "Pediatrics"].map((spec) => (
                <button
                  key={spec || "all"}
                  onClick={() => searchDoctors(spec)}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    specFilter === spec
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {spec || "All"}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {doctors.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                >
                  <div>
                    <p className="font-medium text-slate-900">{doc.fullName}</p>
                    <p className="text-xs text-slate-600">
                      {doc.specialization} · {doc.city} · ₹{doc.feeInr}{" "}
                      {doc.autoConfirm ? "· Auto-confirm" : ""}
                    </p>
                  </div>
                  <button
                    onClick={() => loadAvailability(doc, selectedDate)}
                    className="min-h-[44px] rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    View Slots
                  </button>
                </div>
              ))}
            </div>

            {selectedDoctor && (
              <div className="mt-6 border-t border-slate-200 pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">
                    Slots for {selectedDoctor.fullName}
                  </h3>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => loadAvailability(selectedDoctor, e.target.value)}
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
                  />
                </div>
                <p className="mb-3 text-xs text-slate-500">
                  Online payment: Not implemented in this demo (pay at clinic).
                </p>
                <div className="flex flex-wrap gap-2">
                  {slots.length === 0 && (
                    <p className="text-xs text-slate-500">No schedule on this day.</p>
                  )}
                  {slots.map((s) => (
                    <button
                      key={s.startUtc}
                      disabled={!s.available}
                      onClick={() => bookSlot(s.startUtc)}
                      className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-medium ${
                        s.available
                          ? "border border-teal-600 text-teal-700 hover:bg-teal-50"
                          : "cursor-not-allowed bg-slate-100 text-slate-400 line-through"
                      }`}
                    >
                      {s.localTime} IST
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-lg font-semibold">My Appointments</h2>
            {appointments.length === 0 ? (
              <p className="text-sm text-slate-500">No appointments yet.</p>
            ) : (
              <div className="space-y-3">
                {appointments.map((a) => (
                  <div key={a.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-teal-700">{a.status}</span>
                      <span className="text-xs text-slate-500">
                        {new Date(a.startUtc).toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                        })}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Clinic: {a.clinicId} · ₹{a.feeInr}
                    </p>
                    {["PENDING_CONFIRMATION", "CONFIRMED"].includes(a.status) && (
                      <button
                        onClick={() => performAction(a.id, "cancel")}
                        className="mt-2 rounded border border-red-300 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {(me?.role === "doctor" || me?.role === "clinic_admin") && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold">
            {me.role === "doctor" ? "Doctor Inbox & Today View" : "Clinic Appointments"}
          </h2>
          {appointments.length === 0 ? (
            <p className="text-sm text-slate-500">No appointments found.</p>
          ) : (
            <div className="space-y-3">
              {appointments.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-4"
                >
                  <div>
                    <span className="text-xs font-semibold text-teal-700">{a.status}</span>
                    <p className="text-sm font-medium text-slate-900">
                      Patient: {a.patientEmail ?? a.id}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(a.startUtc).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                      })}{" "}
                      · Clinic: {a.clinicId}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {a.status === "PENDING_CONFIRMATION" && (
                      <>
                        <button
                          onClick={() => performAction(a.id, "confirm")}
                          className="min-h-[44px] rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => performAction(a.id, "reject")}
                          className="min-h-[44px] rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {a.status === "CONFIRMED" && me.role === "doctor" && (
                      <button
                        onClick={() => performAction(a.id, "complete")}
                        className="min-h-[44px] rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Complete
                      </button>
                    )}
                    {["PENDING_CONFIRMATION", "CONFIRMED"].includes(a.status) && (
                      <button
                        onClick={() => performAction(a.id, "cancel")}
                        className="min-h-[44px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {me?.role === "platform_admin" && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-lg font-semibold">Clinics</h2>
            <div className="space-y-2">
              {clinics.map((c) => (
                <div key={c.id} className="rounded-lg border border-slate-200 p-3">
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-slate-600">
                    {c.city} · {c.address}
                  </p>
                </div>
              ))}
            </div>
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-lg font-semibold">Add Clinic</h2>
            <form onSubmit={createClinic} className="space-y-3">
              <input
                required
                value={newClinicName}
                onChange={(e) => setNewClinicName(e.target.value)}
                placeholder="Clinic Name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={newClinicCity}
                onChange={(e) => setNewClinicCity(e.target.value)}
                placeholder="City"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={newClinicAddress}
                onChange={(e) => setNewClinicAddress(e.target.value)}
                placeholder="Address"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Create Clinic
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
