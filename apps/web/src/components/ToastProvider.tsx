"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircleIcon, AlertCircleIcon, InfoIcon, XIcon } from "./icons";

export type ToastVariant = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  pushToast: () => {},
  dismissToast: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const variantClasses: Record<ToastVariant, string> = {
    success:
      "border-emerald-200 dark:border-emerald-800/70 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100",
    error:
      "border-rose-200 dark:border-rose-800/70 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100",
    warning:
      "border-amber-200 dark:border-amber-800/70 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100",
    info:
      "border-teal-200 dark:border-teal-800/70 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100",
  };

  return (
    <ToastContext.Provider value={{ pushToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto animate-fade-up flex items-start gap-3 rounded-2xl border p-4 shadow-xl backdrop-blur-lg ${variantClasses[t.variant]}`}
          >
            <div className="mt-0.5 shrink-0">
              {t.variant === "success" && (
                <CheckCircleIcon className="h-5 w-5 text-emerald-500" />
              )}
              {t.variant === "error" && (
                <AlertCircleIcon className="h-5 w-5 text-rose-500" />
              )}
              {t.variant === "warning" && (
                <AlertCircleIcon className="h-5 w-5 text-amber-500" />
              )}
              {t.variant === "info" && (
                <InfoIcon className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {t.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <XIcon className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
