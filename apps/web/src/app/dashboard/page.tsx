"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ActivityIcon,
  AlertCircleIcon,
  Avatar,
  BellIcon,
  BuildingIcon,
  Button,
  CalendarIcon,
  CareLinkLogo,
  ClockIcon,
  DashboardSkeleton,
  Drawer,
  EmptyState,
  LayoutGridIcon,
  LogOutIcon,
  MenuIcon,
  RefreshIcon,
  RoleBadge,
  SettingsIcon,
  ThemeToggle,
  UserIcon,
  useToast,
} from "@/components/ui";
import {
  AppointmentDetailDrawer,
  ProfileSettingsView,
} from "@/components/dashboard/AppointmentDrawer";
import { PatientWorkspace } from "@/components/dashboard/PatientWorkspace";
import { ClinicalWorkspace } from "@/components/dashboard/ClinicalWorkspace";
import { AdminWorkspace } from "@/components/dashboard/AdminWorkspace";
import {
  formatIstDateTime,
  type AdminMetrics,
  type Appointment,
  type AuditItem,
  type Clinic,
  type DashboardTab,
  type Doctor,
  type NotificationItem,
  type Slot,
  type UserProfile,
} from "@/components/dashboard/types";

interface NavItem {
  id: DashboardTab;
  label: string;
  icon: React.ReactNode;
}

export default function DashboardPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [me, setMe] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Patient state
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [specFilter, setSpecFilter] = useState("");
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [selectedDate, setSelectedDate] = useState(
    new Date(Date.now() + 86400 * 1000).toISOString().slice(0, 10)
  );
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [bookingBusy, setBookingBusy] = useState(false);

  // Shared appointments & admin state
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedAppointment, setSelectedAppointment] =
    useState<Appointment | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [audit, setAudit] = useState<AuditItem[]>([]);

  const apiFetch = useCallback(
    async (path: string, init?: RequestInit) => {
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
    },
    [router]
  );

  const loadInitial = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setError(null);
      try {
        const profile = (await apiFetch("/me")) as UserProfile;
        setMe(profile);

        // Fetch notifications safely without blocking main flow
        apiFetch("/notifications")
          .then((n) => setNotifications(n.notifications ?? []))
          .catch(() => {});

        if (profile.role === "patient") {
          const [docData, apptData, clinicData] = await Promise.all([
            apiFetch("/doctors"),
            apiFetch("/appointments"),
            apiFetch("/clinics").catch(() => ({ clinics: [] })),
          ]);
          setDoctors(docData.doctors ?? []);
          setAppointments(apptData.appointments ?? []);
          setClinics(clinicData.clinics ?? []);
        } else if (
          profile.role === "doctor" ||
          profile.role === "clinic_admin"
        ) {
          const apptData = await apiFetch("/appointments");
          setAppointments(apptData.appointments ?? []);
        } else if (profile.role === "platform_admin") {
          const [clinicData, metricsData, auditData] = await Promise.all([
            apiFetch("/admin/clinics"),
            apiFetch("/admin/metrics").catch(() => null),
            apiFetch("/admin/audit").catch(() => ({ audit: [] })),
          ]);
          setClinics(clinicData.clinics ?? []);
          setMetrics(metricsData);
          setAudit(auditData.audit ?? []);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    loadInitial(false);
    const timer = setInterval(() => {
      loadInitial(true).catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, [loadInitial]);

  async function searchDoctors(spec: string) {
    setSpecFilter(spec);
    try {
      const q = spec ? `?specialization=${encodeURIComponent(spec)}` : "";
      const data = await apiFetch(`/doctors${q}`);
      setDoctors(data.doctors ?? []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to filter doctors";
      pushToast({ variant: "error", title: "Doctor search failed", description: msg });
    }
  }

  async function loadAvailability(doc: Doctor, dateStr: string) {
    setSelectedDoctor(doc);
    setSelectedDate(dateStr);
    setSlotsLoading(true);
    try {
      const data = await apiFetch(
        `/doctors/${doc.id}/availability?from=${dateStr}&to=${dateStr}&clinicId=${doc.clinicId}`
      );
      setSlots(data.days?.[0]?.slots ?? []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load slots";
      pushToast({ variant: "error", title: "Could not load slots", description: msg });
    } finally {
      setSlotsLoading(false);
    }
  }

  async function bookSlot(startUtc: string, notes?: string): Promise<boolean> {
    if (!selectedDoctor) return false;
    setError(null);
    setBookingBusy(true);
    try {
      const data = await apiFetch("/appointments", {
        method: "POST",
        body: JSON.stringify({
          doctorId: selectedDoctor.id,
          clinicId: selectedDoctor.clinicId,
          startUtc,
          ...(notes ? { notes } : {}),
        }),
      });
      pushToast({
        variant: "success",
        title: "Appointment booked",
        description: `Status: ${data.appointment.status.replace(/_/g, " ")}`,
      });
      await loadAvailability(selectedDoctor, selectedDate);
      const apptData = await apiFetch("/appointments");
      setAppointments(apptData.appointments ?? []);
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Booking failed";
      setError(msg);
      pushToast({ variant: "error", title: "Booking failed", description: msg });
      return false;
    } finally {
      setBookingBusy(false);
    }
  }

  async function performAction(
    apptId: string,
    action: "confirm" | "reject" | "cancel" | "complete",
    reason?: string
  ) {
    setError(null);
    setActionBusyId(apptId);
    try {
      const data = await apiFetch(`/appointments/${apptId}/${action}`, {
        method: "POST",
        body: JSON.stringify(reason ? { reason } : {}),
      });
      pushToast({
        variant: "success",
        title: "Appointment updated",
        description: `Status changed to ${String(data.status).replace(/_/g, " ")}`,
      });
      const apptData = await apiFetch("/appointments");
      setAppointments(apptData.appointments ?? []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Action failed";
      setError(msg);
      pushToast({ variant: "error", title: "Action failed", description: msg });
    } finally {
      setActionBusyId(null);
    }
  }

  async function saveSchedule(
    clinicId: string,
    slotMinutes: number,
    windows: Array<{ dayOfWeek: number; startTime: string; endTime: string }>
  ) {
    try {
      await apiFetch(`/doctor/schedule/${encodeURIComponent(clinicId)}`, {
        method: "PUT",
        body: JSON.stringify({ slotMinutes, windows }),
      });
      pushToast({
        variant: "success",
        title: "Schedule published",
        description: `Updated ${clinicId} consultation windows (${slotMinutes} min slots).`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save schedule";
      pushToast({ variant: "error", title: "Schedule update failed", description: msg });
    }
  }

  async function createClinic(input: {
    name: string;
    city: string;
    address: string;
  }): Promise<boolean> {
    try {
      await apiFetch("/admin/clinics", {
        method: "POST",
        body: JSON.stringify(input),
      });
      const clinicData = await apiFetch("/admin/clinics");
      setClinics(clinicData.clinics ?? []);
      pushToast({
        variant: "success",
        title: "Clinic created",
        description: `${input.name} (${input.city}) is now active.`,
      });
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create clinic";
      pushToast({ variant: "error", title: "Could not create clinic", description: msg });
      return false;
    }
  }

  async function saveProfile(input: { fullName: string; phone?: string }) {
    try {
      await apiFetch("/me", {
        method: "PATCH",
        body: JSON.stringify(input),
      });
      setMe((prev) =>
        prev ? { ...prev, fullName: input.fullName, phone: input.phone } : prev
      );
      pushToast({
        variant: "success",
        title: "Profile updated",
        description: "Your CareLink profile preferences were saved.",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Profile update failed";
      pushToast({ variant: "error", title: "Save failed", description: msg });
    }
  }

  async function openAppointmentDetail(appt: Appointment) {
    setSelectedAppointment(appt);
    try {
      const res = await apiFetch(`/appointments/${appt.id}`);
      if (res.appointment) setSelectedAppointment(res.appointment);
    } catch {
      // Keep list record if detail fetch fails
    }
  }

  async function markNotificationRead(id: string) {
    try {
      await apiFetch(`/notifications/${id}/read`, { method: "POST" });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    } catch {
      // Ignore transient errors
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
  }

  const navItems: NavItem[] = useMemo(() => {
    if (!me) return [];
    if (me.role === "patient") {
      return [
        {
          id: "overview",
          label: "Find & Book",
          icon: <LayoutGridIcon className="h-4 w-4" />,
        },
        {
          id: "appointments",
          label: "My Appointments",
          icon: <CalendarIcon className="h-4 w-4" />,
        },
        {
          id: "profile",
          label: "Profile & Settings",
          icon: <SettingsIcon className="h-4 w-4" />,
        },
      ];
    }
    if (me.role === "doctor") {
      return [
        {
          id: "overview",
          label: "Clinical Queue",
          icon: <CalendarIcon className="h-4 w-4" />,
        },
        {
          id: "schedule",
          label: "Weekly Schedule",
          icon: <ClockIcon className="h-4 w-4" />,
        },
        {
          id: "profile",
          label: "Profile & Settings",
          icon: <SettingsIcon className="h-4 w-4" />,
        },
      ];
    }
    if (me.role === "clinic_admin") {
      return [
        {
          id: "overview",
          label: "Clinic Queue",
          icon: <CalendarIcon className="h-4 w-4" />,
        },
        {
          id: "profile",
          label: "Profile & Settings",
          icon: <SettingsIcon className="h-4 w-4" />,
        },
      ];
    }
    return [
      {
        id: "overview",
        label: "Clinics",
        icon: <BuildingIcon className="h-4 w-4" />,
      },
      {
        id: "analytics",
        label: "Metrics & Audit",
        icon: <ActivityIcon className="h-4 w-4" />,
      },
      {
        id: "profile",
        label: "Profile & Settings",
        icon: <SettingsIcon className="h-4 w-4" />,
      },
    ];
  }, [me]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  if (loading) {
    return <DashboardSkeleton />;
  }

  const currentNavLabel =
    navItems.find((n) => n.id === activeTab)?.label ?? "Workspace";

  return (
    <div className="min-h-[calc(100vh-88px)] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 border-r border-slate-200/80 dark:border-slate-800/90 bg-white/75 dark:bg-[#0B1220]/85 backdrop-blur-md">
        <div className="flex items-center gap-3 border-b border-slate-200/70 dark:border-slate-800 px-5 py-4">
          <CareLinkLogo className="h-9 w-9" />
          <div>
            <p className="font-display text-lg font-semibold text-slate-900 dark:text-white leading-tight">
              CareLink
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Clinical Console
            </p>
          </div>
        </div>

        <nav aria-label="Dashboard sections" className="flex-1 space-y-1.5 p-4">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[44px] flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-gradient-to-r from-[#0E7C86] to-[#2563EB] text-white shadow-md shadow-teal-700/20"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-slate-800/80"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {me && (
          <div className="border-t border-slate-200/70 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center gap-3 rounded-2xl bg-slate-100/80 dark:bg-slate-900/70 p-3">
              <Avatar name={me.fullName || me.email} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {me.fullName}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {me.role.replace(/_/g, " ")}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={logout}
            >
              <LogOutIcon className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        )}
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-6">
        {/* Topbar */}
        <header className="sticky top-0 z-20 glass-nav px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex lg:hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200"
              >
                <MenuIcon className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white truncate">
                    {currentNavLabel}
                  </h1>
                  {me && <RoleBadge role={me.role} />}
                </div>
                {me?.clinicIds && me.clinicIds.length > 0 && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Scoped Clinic: {me.clinicIds.join(", ")}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => loadInitial(true)}
                aria-label="Refresh dashboard data"
                title="Refresh data"
              >
                <RefreshIcon
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                />
                <span className="hidden sm:inline">Refresh</span>
              </Button>

              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                aria-label="Open notifications"
                className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200/90 dark:border-slate-700/90 bg-white/80 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <BellIcon className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F97316] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              <ThemeToggle compact />

              {me && (
                <button
                  type="button"
                  onClick={() => setActiveTab("profile")}
                  aria-label="Open profile settings"
                  className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/70 py-1 pl-1.5 pr-3 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <Avatar name={me.fullName || me.email} size="xs" />
                  <span className="max-w-[120px] truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {me.fullName}
                  </span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 space-y-6">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/90 dark:bg-rose-950/60 p-4 text-sm text-rose-800 dark:text-rose-200"
            >
              <AlertCircleIcon className="h-5 w-5 shrink-0 text-rose-500 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {activeTab === "profile" && me ? (
            <ProfileSettingsView profile={me} onSave={saveProfile} />
          ) : me?.role === "patient" ? (
            <PatientWorkspace
              tab={activeTab}
              doctors={doctors}
              clinics={clinics}
              specFilter={specFilter}
              selectedDoctor={selectedDoctor}
              selectedDate={selectedDate}
              slots={slots}
              slotsLoading={slotsLoading}
              appointments={appointments}
              bookingBusy={bookingBusy}
              actionBusyId={actionBusyId}
              onSearchDoctors={searchDoctors}
              onLoadAvailability={loadAvailability}
              onBookSlot={bookSlot}
              onCancelAppointment={(id) => performAction(id, "cancel")}
              onSelectAppointment={openAppointmentDetail}
              onTabChange={setActiveTab}
            />
          ) : me?.role === "doctor" || me?.role === "clinic_admin" ? (
            <ClinicalWorkspace
              tab={activeTab}
              profile={me}
              appointments={appointments}
              actionBusyId={actionBusyId}
              onAction={performAction}
              onSelectAppointment={openAppointmentDetail}
              onSaveSchedule={saveSchedule}
            />
          ) : me?.role === "platform_admin" ? (
            <AdminWorkspace
              tab={activeTab}
              clinics={clinics}
              metrics={metrics}
              audit={audit}
              onCreateClinic={createClinic}
            />
          ) : null}
        </div>
      </div>

      {/* Mobile Bottom Tab Bar */}
      {navItems.length > 0 && (
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-lg px-2 py-1.5 lg:hidden"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "text-[#0E7C86] dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/50"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {item.icon}
                <span className="truncate max-w-[90px]">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Mobile Drawer Navigation */}
      <Drawer
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        side="left"
        title="CareLink Menu"
        subtitle={me ? `${me.fullName} · ${me.role.replace(/_/g, " ")}` : undefined}
      >
        <div className="space-y-2">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full min-h-[44px] flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  active
                    ? "bg-gradient-to-r from-[#0E7C86] to-[#2563EB] text-white"
                    : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button variant="danger" className="w-full" onClick={logout}>
              <LogOutIcon className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </Drawer>

      {/* Notifications Drawer */}
      <Drawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Notifications"
        subtitle="Live status polling every 15s (no PHI included)."
      >
        {notifications.length === 0 ? (
          <EmptyState
            icon={<BellIcon className="h-5 w-5" />}
            title="All caught up"
            description="No new notifications from /notifications. Appointment updates appear directly in your queue."
          />
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-2xl border p-3.5 text-xs ${
                  n.read
                    ? "border-slate-200/80 dark:border-slate-800 opacity-75"
                    : "border-teal-300 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/30"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {n.event.replace(/_/g, " ")}
                  </p>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="text-[11px] font-semibold text-[#0E7C86] dark:text-teal-300 hover:underline"
                    >
                      Mark read
                    </button>
                  )}
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  {n.message}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {formatIstDateTime(n.createdAt)}
                </p>
              </div>
            ))}
          </div>
        )}
      </Drawer>

      {/* Appointment Details Drawer */}
      {me && (
        <AppointmentDetailDrawer
          appointment={selectedAppointment}
          role={me.role}
          onClose={() => setSelectedAppointment(null)}
          onAction={performAction}
          actionBusyId={actionBusyId}
        />
      )}
    </div>
  );
}
