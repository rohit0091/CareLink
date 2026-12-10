import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Fraunces } from "next/font/google";
import { EMERGENCY_NOTICE } from "@carelink/shared";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ToastProvider";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CareLink — Calm, Clinical, Alive",
  description:
    "Multi-clinic healthcare appointment and digital care platform (Portfolio Demo)",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${sans.variable} ${display.variable}`}
    >
      <body className="min-h-screen flex flex-col antialiased selection:bg-teal-500/20 selection:text-teal-900 dark:selection:text-teal-200">
        <ThemeProvider>
          <ToastProvider>
            <div className="border-b border-orange-200/80 dark:border-orange-900/50 bg-gradient-to-r from-amber-50 via-orange-50/90 to-amber-50 dark:from-amber-950/70 dark:via-orange-950/50 dark:to-amber-950/70 px-4 py-2 text-center text-xs font-medium text-amber-950 dark:text-amber-200">
              <span className="inline-flex items-center gap-2">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[#F97316]"
                  aria-hidden="true"
                />
                {EMERGENCY_NOTICE}
              </span>
            </div>

            <main className="flex-1">{children}</main>

            <footer className="border-t border-slate-200/80 dark:border-slate-800/90 bg-white/75 dark:bg-[#0B1220]/90 backdrop-blur-md">
              <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:px-6">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#34D399]" aria-hidden="true" />
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    CareLink
                  </span>
                  <span>· Calm. Clinical. Alive.</span>
                </div>
                <p className="text-center sm:text-right">
                  Portfolio Demo · Not certified for clinical, legal, or regulatory use · Synthetic data only
                </p>
              </div>
            </footer>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
