"use client";

import React, { useMemo, useState } from "react";
import {
  ActivityIcon,
  BarSeriesChart,
  BuildingIcon,
  Button,
  Card,
  CardHeader,
  EmptyState,
  FileTextIcon,
  Input,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
  ShieldCheckIcon,
  StatCard,
  StatusBreakdownChart,
} from "@/components/ui";
import {
  formatIstDateTime,
  type AdminMetrics,
  type AuditItem,
  type Clinic,
  type DashboardTab,
} from "./types";

export function AdminWorkspace({
  tab,
  clinics,
  metrics,
  audit,
  onCreateClinic,
}: {
  tab: DashboardTab;
  clinics: Clinic[];
  metrics: AdminMetrics | null;
  audit: AuditItem[];
  onCreateClinic: (input: {
    name: string;
    city: string;
    address: string;
  }) => Promise<boolean>;
}) {
  const [clinicQuery, setClinicQuery] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("Mumbai");
  const [address, setAddress] = useState("");
  const [creating, setCreating] = useState(false);

  const uniqueCities = useMemo(
    () => new Set(clinics.map((c) => c.city.toLowerCase())).size,
    [clinics]
  );

  const filteredClinics = useMemo(() => {
    const q = clinicQuery.trim().toLowerCase();
    if (!q) return clinics;
    return clinics.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
    );
  }, [clinics, clinicQuery]);

  const dailySeries = useMemo(() => {
    if (!metrics?.dailyCounts) return [];
    if (Array.isArray(metrics.dailyCounts)) {
      return metrics.dailyCounts.map((d) => ({ label: d.date, value: d.count }));
    }
    return Object.entries(metrics.dailyCounts).map(([label, value]) => ({
      label,
      value,
    }));
  }, [metrics]);

  const statusCounts = metrics?.statusCounts ?? {};

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !city.trim() || !address.trim()) return;
    setCreating(true);
    try {
      const ok = await onCreateClinic({
        name: name.trim(),
        city: city.trim(),
        address: address.trim(),
      });
      if (ok) {
        setName("");
        setAddress("");
      }
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Clinics"
          value={clinics.length}
          hint="Onboarded tenants"
          tone="teal"
          icon={<BuildingIcon className="h-5 w-5" />}
        />
        <StatCard
          label="Cities Covered"
          value={uniqueCities}
          hint="Regional footprint"
          tone="blue"
          icon={<MapPinIcon className="h-5 w-5" />}
        />
        <StatCard
          label="Audit Events"
          value={audit.length}
          hint="Today's log entries"
          tone="amber"
          icon={<ShieldCheckIcon className="h-5 w-5" />}
        />
        <StatCard
          label="Confirmed Metrics"
          value={statusCounts.CONFIRMED ?? 0}
          hint="From platform metrics"
          tone="emerald"
          icon={<ActivityIcon className="h-5 w-5" />}
        />
      </div>

      {tab === "analytics" ? (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <StatusBreakdownChart
                title="Platform Status Distribution"
                segments={[
                  {
                    label: "Pending",
                    value: statusCounts.PENDING_CONFIRMATION ?? 0,
                    color: "#F59E0B",
                  },
                  {
                    label: "Confirmed",
                    value: statusCounts.CONFIRMED ?? 0,
                    color: "#10B981",
                  },
                  {
                    label: "Completed",
                    value: statusCounts.COMPLETED ?? 0,
                    color: "#2563EB",
                  },
                  {
                    label: "Cancelled",
                    value:
                      (statusCounts.CANCELLED ?? 0) +
                      (statusCounts.CANCELLED_BY_PATIENT ?? 0) +
                      (statusCounts.CANCELLED_BY_CLINIC ?? 0) +
                      (statusCounts.REJECTED ?? 0),
                    color: "#EF4444",
                  },
                ]}
              />
            </Card>

            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Daily Appointment Volume
              </p>
              <BarSeriesChart
                data={dailySeries}
                emptyLabel="No daily appointment counts returned by /admin/metrics yet."
              />
            </Card>
          </div>

          <Card className="overflow-hidden">
            <CardHeader
              title="Audit Log Feed"
              subtitle="Live response from /admin/audit (append-only audit pipeline)."
              icon={<FileTextIcon className="h-4 w-4" />}
            />
            {audit.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<FileTextIcon className="h-5 w-5" />}
                  title="No audit records yet"
                  description="Audit events appear here when returned by the platform audit endpoint."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Action</th>
                      <th className="px-5 py-3 font-semibold">Actor</th>
                      <th className="px-5 py-3 font-semibold">Clinic</th>
                      <th className="px-5 py-3 font-semibold">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                    {audit.map((item, idx) => (
                      <tr key={item.id ?? idx}>
                        <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                          {item.action ?? "EVENT"}
                        </td>
                        <td className="px-5 py-3 text-xs font-mono text-slate-600 dark:text-slate-300">
                          {item.actorSub ?? "—"}
                        </td>
                        <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                          {item.clinicId ?? "—"}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                          {item.createdAt ? formatIstDateTime(item.createdAt) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Clinics list */}
          <Card className="lg:col-span-7 overflow-hidden">
            <CardHeader
              title="Registered Clinics"
              subtitle="Multi-tenant clinics indexed across cities."
              icon={<BuildingIcon className="h-4 w-4" />}
            />
            <div className="border-b border-slate-200/70 dark:border-slate-800 px-5 py-3">
              <Input
                aria-label="Search clinics"
                leadingIcon={<SearchIcon className="h-4 w-4" />}
                value={clinicQuery}
                onChange={(e) => setClinicQuery(e.target.value)}
                placeholder="Filter by clinic name, city, or address..."
              />
            </div>

            {filteredClinics.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<BuildingIcon className="h-5 w-5" />}
                  title="No clinics found"
                  description="Create your first clinic using the onboarding form."
                />
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {filteredClinics.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition"
                  >
                    <div>
                      <p className="font-semibold text-sm text-slate-900 dark:text-white">
                        {c.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {c.city} · {c.address}
                      </p>
                    </div>
                    <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                      {c.id}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Add clinic form */}
          <Card glass className="lg:col-span-5 h-fit">
            <CardHeader
              title="Onboard New Clinic"
              subtitle="Provision a new tenant clinic in CareLink."
              icon={<PlusIcon className="h-4 w-4" />}
            />
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              <Input
                label="Clinic Name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="CareLink Wellness Center"
              />
              <Input
                label="City"
                required
                minLength={2}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Mumbai"
              />
              <Input
                label="Street Address"
                required
                minLength={5}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="14 Marine Drive, Churchgate"
              />
              <Button type="submit" loading={creating} className="w-full">
                Create Clinic
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
