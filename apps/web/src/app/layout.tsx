import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Fraunces } from "next/font/google";
import { EMERGENCY_NOTICE } from "@carelink/shared";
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
  description: "Multi-clinic healthcare appointment and digital care platform (Portfolio Demo)",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body className="min-h-screen flex flex-col antialiased">
        <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200/80 dark:border-amber-800/60 px-4 py-2 text-center text-xs font-medium text-amber-900 dark:text-amber-200">
          {EMERGENCY_NOTICE}
        </div>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-950/70 backdrop-blur px-4 py-5 text-center text-xs text-slate-500 dark:text-slate-400">
          CareLink Portfolio Demo · Not certified for clinical, legal, or regulatory use · Synthetic data only
        </footer>
      </body>
    </html>
  );
}
