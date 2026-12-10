"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CareLinkLogo, EcgLine, ThemeToggle } from "@/components/ui";

export default function HomePage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register" | "verify">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (mode === "login") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message ?? "Login failed");
        router.push("/dashboard");
      } else if (mode === "register") {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password, fullName }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message ?? "Registration failed");
        setMessage("Verification code sent to your email. Please verify below.");
        setMode("verify");
      } else {
        const res = await fetch("/api/auth/verify", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, code }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message ?? "Verification failed");
        setMessage("Email verified! You can now sign in.");
        setMode("login");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative overflow-hidden">
      {/* Aurora background blobs */}
      <div
        className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-teal-300/30 dark:bg-teal-500/15 blur-3xl animate-float"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-20 -right-32 h-96 w-96 rounded-full bg-blue-400/25 dark:bg-blue-600/15 blur-3xl animate-float"
        aria-hidden="true"
      />

      {/* Glass Navbar */}
      <nav className="sticky top-0 z-20 glass-card border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <CareLinkLogo className="h-9 w-9" />
            <span className="font-display text-xl font-semibold tracking-tight">CareLink</span>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="#auth-card"
              className="hidden sm:inline-flex min-h-[44px] items-center rounded-xl bg-gradient-to-r from-[#0E7C86] to-[#2563EB] px-4 py-2 text-sm font-semibold text-white shadow-md shadow-teal-600/20 hover:opacity-95 transition"
            >
              Find a Doctor
            </a>
            <ThemeToggle />
          </div>
        </div>
      </nav>

      {/* Hero + Auth */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-12 lg:grid-cols-12 lg:py-16">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Multi-Clinic Digital Care
          </div>

          <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Your health,{" "}
            <span className="bg-gradient-to-r from-[#0E7C86] to-[#2563EB] bg-clip-text text-transparent">
              beautifully organised.
            </span>
          </h1>

          <p className="max-w-xl text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Book verified doctors across clinics in seconds, track your appointments in real time,
            and keep your care journey calm and clear.
          </p>

          <EcgLine className="w-full max-w-md h-12" />

          {/* Bento Value Props */}
          <div className="grid gap-3 sm:grid-cols-3 pt-2">
            {[
              { title: "Instant Slots", desc: "Atomic booking with zero double-bookings." },
              { title: "Multi-Clinic", desc: "Strict tenant isolation per clinic." },
              { title: "Private by Design", desc: "HttpOnly cookies & role-scoped access." },
            ].map((item) => (
              <div
                key={item.title}
                className="glass-card rounded-2xl p-4 shadow-sm hover:-translate-y-0.5 transition"
              >
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Auth Card */}
        <div id="auth-card" className="lg:col-span-5">
          <div className="glass-card rounded-2xl p-6 shadow-xl">
            <div className="mb-6 flex gap-2 border-b border-slate-200/70 dark:border-slate-700/70 pb-3">
              <button
                type="button"
                onClick={() => setMode("login")}
                className={`min-h-[44px] flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                  mode === "login"
                    ? "bg-gradient-to-r from-[#0E7C86] to-[#2563EB] text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode("register")}
                className={`min-h-[44px] flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                  mode === "register"
                    ? "bg-gradient-to-r from-[#0E7C86] to-[#2563EB] text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                Register
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 p-3 text-sm text-rose-700 dark:text-rose-200" role="alert">
                {error}
              </div>
            )}
            {message && (
              <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 p-3 text-sm text-emerald-800 dark:text-emerald-200">
                {message}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <div>
                  <label className="block text-sm font-medium mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    placeholder="Aarav Demo"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  placeholder="patient.one@carelink.demo"
                />
              </div>

              {mode !== "verify" && (
                <div>
                  <label className="block text-sm font-medium mb-1">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    placeholder="••••••••"
                  />
                </div>
              )}

              {mode === "verify" && (
                <div>
                  <label className="block text-sm font-medium mb-1">Verification Code</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    placeholder="123456"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#0E7C86] to-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-teal-600/25 hover:opacity-95 active:scale-[0.99] disabled:opacity-50 transition"
              >
                {loading
                  ? "Please wait..."
                  : mode === "login"
                    ? "Sign In"
                    : mode === "register"
                      ? "Create Patient Account"
                      : "Verify Email"}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
