import type { Metadata } from "next";
import { EMERGENCY_NOTICE } from "@carelink/shared";
import "./globals.css";

export const metadata: Metadata = {
  title: "CareLink — Healthcare Appointment Platform (Demo)",
  description: "Multi-clinic healthcare appointment and digital care platform demo",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-900">
          {EMERGENCY_NOTICE}
        </div>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200 bg-white px-4 py-4 text-center text-xs text-slate-500">
          CareLink Portfolio Demo · Not certified for clinical, legal, or regulatory use · Synthetic data only · Online payment, document upload &amp; notifications: Not implemented in this demo
        </footer>
      </body>
    </html>
  );
}
