"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ActivityIcon,
  AlertCircleIcon,
  ArrowRightIcon,
  BuildingIcon,
  Button,
  CalendarIcon,
  Card,
  CareLinkLogo,
  CheckCircleIcon,
  ClockIcon,
  EcgLine,
  Input,
  MenuIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
  ThemeToggle,
  UserIcon,
  XIcon,
  useToast,
} from "@/components/ui";

export default function HomePage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [mode, setMode] = useState<"login" | "register" | "verify">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function switchMode(next: "login" | "register" | "verify") {
    setMode(next);
    setError(null);
    setMessage(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (mode !== "verify" && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (mode === "register" && fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "login") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: email.trim(), password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message ?? "Login failed");
        pushToast({
          variant: "success",
          title: "Signed in to CareLink",
          description: "Redirecting to your workspace...",
        });
        router.push("/dashboard");
      } else if (mode === "register") {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
            password,
            fullName: fullName.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok)
          throw new Error(data.error?.message ?? "Registration failed");
        setMessage(
          "Verification code sent to your email. Enter it below to activate your account."
        );
        setMode("verify");
      } else {
        const res = await fetch("/api/auth/verify", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: email.trim(), code: code.trim() }),
        });
        const data = await res.json();
        if (!res.ok)
          throw new Error(data.error?.message ?? "Verification failed");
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
    <div className="relative overflow-x-clip">
      {/* Subtle ambient clinical aurora */}
      <div
        className="pointer-events-none absolute -top-36 -left-32 h-[28rem] w-[28rem] rounded-full bg-[#0E7C86]/20 dark:bg-[#0E7C86]/20 blur-3xl animate-float"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-28 -right-32 h-[26rem] w-[26rem] rounded-full bg-[#2563EB]/15 dark:bg-[#2563EB]/20 blur-3xl animate-float"
        aria-hidden="true"
      />

      {/* Sticky Glass Navigation */}
      <header className="sticky top-0 z-30 glass-nav">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <a href="#" className="flex items-center gap-3 group">
            <CareLinkLogo className="h-9 w-9 transition-transform group-hover:scale-105" />
            <div>
              <span className="font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
                CareLink
              </span>
              <span className="hidden sm:block text-[11px] font-medium text-slate-500 dark:text-slate-400 -mt-0.5">
                Multi-Clinic Care Platform
              </span>
            </div>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#features"
              className="hover:text-[#0E7C86] dark:hover:text-teal-300 transition"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#0E7C86] dark:hover:text-teal-300 transition"
            >
              How It Works
            </a>
            <a
              href="#roles"
              className="hover:text-[#0E7C86] dark:hover:text-teal-300 transition"
            >
              Role Portals
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <a
              href="#auth-card"
              onClick={() => switchMode("login")}
              className="hidden sm:inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#0E7C86] to-[#2563EB] px-4 py-2 text-sm font-semibold text-white shadow-md shadow-teal-700/20 hover:brightness-105 transition"
            >
              <span>Sign In</span>
              <ArrowRightIcon className="h-4 w-4" />
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              className="inline-flex md:hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200"
            >
              {mobileMenuOpen ? (
                <XIcon className="h-5 w-5" />
              ) : (
                <MenuIcon className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile navigation panel */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200/70 dark:border-slate-800 bg-white/95 dark:bg-[#0B1220]/95 px-4 py-4 md:hidden">
            <div className="flex flex-col gap-2 text-sm font-medium">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                How It Works
              </a>
              <a
                href="#roles"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Role Portals
              </a>
              <a
                href="#auth-card"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-1 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-gradient-to-r from-[#0E7C86] to-[#2563EB] px-4 py-2.5 font-semibold text-white"
              >
                Sign In / Register
              </a>
            </div>
          </div>
        )}
      </header>

      {/* Hero + Auth Card */}
      <section className="relative clinical-grid">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:py-20">
          {/* Left Hero Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-white/80 dark:bg-slate-900/70 px-3.5 py-1.5 text-xs font-semibold text-[#0E7C86] dark:text-teal-300 shadow-sm backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-[#34D399] animate-pulse" />
              Calm. Clinical. Alive. · Multi-Clinic Care
            </div>

            <h1 className="font-display text-4xl font-semibold leading-[1.12] tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-[3.4rem]">
              Your health,{" "}
              <span className="bg-gradient-to-r from-[#0E7C86] via-[#1774B8] to-[#2563EB] bg-clip-text text-transparent">
                beautifully organised.
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
              Find verified specialists across clinics, reserve real-time IST
              consultation slots with zero double-bookings, and track every step
              from pending request to completed care.
            </p>

            {/* Primary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#auth-card"
                onClick={() => switchMode("register")}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0E7C86] to-[#2563EB] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-700/25 hover:brightness-105 transition"
              >
                <span>Create Patient Account</span>
                <ArrowRightIcon className="h-4 w-4" />
              </a>
              <a
                href="#how-it-works"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-slate-300/90 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 px-5 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition"
              >
                See How It Works
              </a>
            </div>

            {/* ECG Clinical Pulse */}
            <div className="pt-2">
              <EcgLine className="h-11 w-full max-w-md" />
            </div>

            {/* Trust Indicators */}
            <div className="grid gap-3 pt-1 sm:grid-cols-3">
              <div className="glass-card rounded-2xl p-4 shadow-sm transition hover:-translate-y-0.5">
                <div className="flex items-center gap-2 text-[#0E7C86] dark:text-teal-300">
                  <ClockIcon className="h-4 w-4 shrink-0" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Atomic Slots
                  </p>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Transactional booking locks prevent double-booked time slots.
                </p>
              </div>
              <div className="glass-card rounded-2xl p-4 shadow-sm transition hover:-translate-y-0.5">
                <div className="flex items-center gap-2 text-[#2563EB] dark:text-blue-400">
                  <BuildingIcon className="h-4 w-4 shrink-0" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Multi-Clinic Scope
                  </p>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Strict tenant isolation keeps every clinic’s records separate.
                </p>
              </div>
              <div className="glass-card rounded-2xl p-4 shadow-sm transition hover:-translate-y-0.5">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-[#34D399]">
                  <ShieldCheckIcon className="h-4 w-4 shrink-0" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    HttpOnly Sessions
                  </p>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Cognito JWTs stay inside server-only HttpOnly BFF cookies.
                </p>
              </div>
            </div>
          </div>

          {/* Right Auth Card */}
          <div id="auth-card" className="lg:col-span-5">
            <Card glass className="p-6 sm:p-7 shadow-glass-lg">
              <div className="mb-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0E7C86] dark:text-teal-300">
                  Secure Access
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-white">
                  {mode === "login"
                    ? "Welcome back"
                    : mode === "register"
                    ? "Create your account"
                    : "Verify your email"}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {mode === "login"
                    ? "Sign in with your Patient, Doctor, or Admin credentials."
                    : mode === "register"
                    ? "Register a new patient profile to book clinic visits."
                    : "Enter the 6-digit verification code sent to your inbox."}
                </p>
              </div>

              {/* Auth Mode Switcher */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="mb-5 flex gap-1.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-100/80 dark:bg-slate-900/70 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "login"}
                  onClick={() => switchMode("login")}
                  className={`min-h-[44px] flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    mode === "login"
                      ? "bg-gradient-to-r from-[#0E7C86] to-[#2563EB] text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "register"}
                  onClick={() => switchMode("register")}
                  className={`min-h-[44px] flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    mode === "register"
                      ? "bg-gradient-to-r from-[#0E7C86] to-[#2563EB] text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Register
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/90 dark:bg-rose-950/60 p-3.5 text-xs font-medium text-rose-800 dark:text-rose-200"
                >
                  <AlertCircleIcon className="h-4 w-4 shrink-0 text-rose-500 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {message && (
                <div
                  role="status"
                  className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/90 dark:bg-emerald-950/60 p-3.5 text-xs font-medium text-emerald-800 dark:text-emerald-200"
                >
                  <CheckCircleIcon className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
                  <span>{message}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {mode === "register" && (
                  <Input
                    label="Full Name"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    leadingIcon={<UserIcon className="h-4 w-4" />}
                    placeholder="Aarav Sharma"
                  />
                )}

                <Input
                  label="Email Address"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="patient.one@carelink.demo"
                />

                {mode !== "verify" && (
                  <Input
                    label="Password"
                    type="password"
                    required
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    hint={
                      mode === "register"
                        ? "Minimum 8 characters with letters & numbers recommended."
                        : undefined
                    }
                  />
                )}

                {mode === "verify" && (
                  <Input
                    label="Verification Code"
                    type="text"
                    required
                    inputMode="numeric"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="123456"
                    hint="Check the email address you registered with."
                  />
                )}

                <Button
                  type="submit"
                  size="lg"
                  loading={loading}
                  className="w-full mt-2"
                >
                  {loading
                    ? "Authenticating..."
                    : mode === "login"
                    ? "Sign In to Dashboard"
                    : mode === "register"
                    ? "Create Patient Account"
                    : "Verify Email Address"}
                </Button>

                {mode === "verify" && (
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className="w-full text-center text-xs font-medium text-[#0E7C86] dark:text-teal-300 hover:underline pt-1"
                  >
                    Already verified? Return to Sign In
                  </button>
                )}
              </form>

              <div className="mt-5 border-t border-slate-200/70 dark:border-slate-800 pt-4 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Protected by AWS Cognito</span>
                <span>Role-scoped access</span>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Feature Cards */}
      <section
        id="features"
        className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-18"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0E7C86] dark:text-teal-300">
            Clinical Precision
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Designed for calm care coordination
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Every workflow is built on predictable appointment state transitions,
            explicit role boundaries, and real-time slot visibility.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: <StethoscopeIcon className="h-5 w-5" />,
              title: "Specialty Discovery",
              desc: "Filter doctors by specialization and clinic, inspect consultation fees in INR, and see instant auto-confirm status.",
              tone: "text-[#0E7C86] bg-teal-500/10 border-teal-500/20",
            },
            {
              icon: <CalendarIcon className="h-5 w-5" />,
              title: "Live IST Availability",
              desc: "Pick any date to inspect open vs. booked time slots in Asia/Kolkata time with clear visual states.",
              tone: "text-[#2563EB] bg-blue-500/10 border-blue-500/20",
            },
            {
              icon: <ActivityIcon className="h-5 w-5" />,
              title: "Verified Lifecycle",
              desc: "Every booking follows a strict state machine from Pending or Confirmed through Completed, Cancelled, or Rejected.",
              tone: "text-emerald-600 dark:text-[#34D399] bg-emerald-500/10 border-emerald-500/20",
            },
            {
              icon: <ShieldCheckIcon className="h-5 w-5" />,
              title: "Isolated Multi-Tenancy",
              desc: "Clinic admins and doctors only see appointments scoped to their assigned clinic and patient roster.",
              tone: "text-[#F97316] bg-orange-500/10 border-orange-500/20",
            },
          ].map((feat) => (
            <Card
              key={feat.title}
              className="p-5 transition hover:-translate-y-1 hover:shadow-md"
            >
              <div
                className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${feat.tone}`}
              >
                {feat.icon}
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                {feat.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {feat.desc}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-y border-slate-200/70 dark:border-slate-800/80 bg-white/55 dark:bg-[#0F172A]/60 py-14"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0E7C86] dark:text-teal-300">
              How CareLink Works
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-white">
              From search to consultation in three steps
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Sign in securely",
                desc: "Patients register & verify via email; doctors and clinic admins sign in to their role-scoped dashboard.",
              },
              {
                step: "02",
                title: "Select doctor & IST slot",
                desc: "Browse doctors by specialty, pick a date, and choose an open slot. Bookings write atomically so two patients never claim the same slot.",
              },
              {
                step: "03",
                title: "Track & manage visits",
                desc: "Clinicians confirm, reject with reason, or complete visits while patients view live status updates and cancel cleanly if plans change.",
              },
            ].map((item) => (
              <Card key={item.step} glass className="relative p-6">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0E7C86] to-[#2563EB] text-xs font-bold text-white shadow-sm">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.desc}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Role Portals */}
      <section id="roles" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0E7C86] dark:text-teal-300">
              Role-Based Workspaces
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-slate-900 dark:text-white">
              Tailored views for every participant
            </h2>
          </div>
          <a
            href="#auth-card"
            className="text-xs font-semibold text-[#0E7C86] dark:text-teal-300 hover:underline inline-flex items-center gap-1"
          >
            <span>Open sign-in card</span>
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {[
            {
              role: "Patient Portal",
              cta: "Sign in as Patient",
              badge: "Self-Service Booking",
              color: "from-[#0E7C86] to-teal-500",
              bullets: [
                "Search doctors across specialties & clinics",
                "Inspect live available vs. booked IST slots",
                "View appointment status, clinic fee & cancel anytime",
              ],
            },
            {
              role: "Doctor Console",
              cta: "Sign in as Doctor",
              badge: "Clinical Queue",
              color: "from-[#2563EB] to-indigo-500",
              bullets: [
                "Review incoming appointment requests & patient notes",
                "Confirm, reject with explicit reason, or mark complete",
                "Configure weekly slot windows per affiliated clinic",
              ],
            },
            {
              role: "Clinic & Platform Admin",
              cta: "Sign in as Admin",
              badge: "Operations & Tenancy",
              color: "from-emerald-600 to-[#0E7C86]",
              bullets: [
                "Clinic admins manage appointments within their clinic",
                "Platform admins onboard and inspect clinics by city",
                "View real-time status distributions and audit logs",
              ],
            },
          ].map((card) => (
            <Card key={card.role} className="overflow-hidden flex flex-col">
              <div className={`h-1.5 w-full bg-gradient-to-r ${card.color}`} />
              <div className="flex-1 p-6">
                <span className="inline-block rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {card.badge}
                </span>
                <h3 className="mt-3 font-display text-xl font-semibold text-slate-900 dark:text-white">
                  {card.role}
                </h3>
                <ul className="mt-4 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                  {card.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2">
                      <CheckCircleIcon className="h-4 w-4 shrink-0 text-[#34D399] mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-slate-200/70 dark:border-slate-800 px-6 py-3.5 bg-slate-50/70 dark:bg-slate-900/40">
                <a
                  href="#auth-card"
                  onClick={() => switchMode("login")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E7C86] dark:text-teal-300 hover:underline"
                >
                  <span>{card.cta}</span>
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </a>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
