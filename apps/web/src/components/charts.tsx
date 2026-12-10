"use client";

import React from "react";

export interface BreakdownSegment {
  label: string;
  value: number;
  color: string;
}

export function StatusBreakdownChart({
  title,
  segments,
}: {
  title: string;
  segments: BreakdownSegment[];
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {title}
        </p>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {total} total
        </span>
      </div>

      {/* Stacked horizontal bar */}
      <div
        className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
        role="img"
        aria-label={`${title}: ${segments
          .map((s) => `${s.label} ${s.value}`)
          .join(", ")}`}
      >
        {total === 0 ? (
          <div className="h-full w-full bg-slate-200/70 dark:bg-slate-800" />
        ) : (
          segments
            .filter((s) => s.value > 0)
            .map((s) => (
              <div
                key={s.label}
                style={{
                  width: `${Math.max((s.value / total) * 100, 4)}%`,
                  backgroundColor: s.color,
                }}
                className="h-full transition-all duration-300"
                title={`${s.label}: ${s.value}`}
              />
            ))
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {segments.map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2"
          >
            <div className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
                aria-hidden="true"
              />
              <span className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                {s.label}
              </span>
            </div>
            <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
              {s.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BarSeriesChart({
  data,
  emptyLabel = "No timeline records yet",
}: {
  data: Array<{ label: string; value: number }>;
  emptyLabel?: string;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
        {emptyLabel}
      </div>
    );
  }

  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="flex h-40 items-end gap-3 pt-4" role="img" aria-label="Activity bar chart">
      {data.map((d) => {
        const pct = Math.max(Math.round((d.value / max) * 100), d.value > 0 ? 12 : 4);
        return (
          <div key={d.label} className="flex flex-1 flex-col items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {d.value}
            </span>
            <div className="flex h-24 w-full items-end justify-center rounded-lg bg-slate-100/80 dark:bg-slate-800/60 p-1">
              <div
                className="w-full max-w-[36px] rounded-md bg-gradient-to-t from-[#0E7C86] to-[#2563EB] transition-all duration-300"
                style={{ height: `${pct}%` }}
              />
            </div>
            <span className="max-w-full truncate text-[11px] text-slate-500 dark:text-slate-400">
              {d.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
