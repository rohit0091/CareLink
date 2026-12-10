"use client";

import React from "react";
import { useTheme } from "./ThemeProvider";
import { MoonIcon, SunIcon } from "./icons";

export function CareLinkLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="cl-grad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E7C86" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#cl-grad)" />
      <path
        d="M8 21h5l3-7 4 13 3-8 2 2h7"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function EcgLine({ className = "w-full h-12" }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="ecg-grad" x1="0" y1="0" x2="360" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5EEAD4" />
          <stop offset="50%" stopColor="#0E7C86" />
          <stop offset="100%" stopColor="#60A5FA" />
        </linearGradient>
      </defs>
      <path
        d="M0 24h70l12-14 14 28 12-20 8 6h64l12-16 14 32 12-22 8 6h134"
        stroke="url(#ecg-grad)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-ecg"
      />
    </svg>
  );
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, mounted, toggleTheme } = useTheme();
  const dark = mounted && theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200/90 dark:border-slate-700/90 bg-white/80 dark:bg-slate-900/70 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
    >
      {dark ? (
        <SunIcon className="h-4 w-4 text-amber-400" />
      ) : (
        <MoonIcon className="h-4 w-4 text-slate-600" />
      )}
      {!compact && <span>{dark ? "Light" : "Dark"}</span>}
    </button>
  );
}

export * from "./primitives";
export * from "./charts";
export * from "./icons";
export { useToast } from "./ToastProvider";
export { useTheme } from "./ThemeProvider";
