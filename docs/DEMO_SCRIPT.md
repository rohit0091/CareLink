# CareLink Mentor Demo Script (10 Minutes)

1. **Problem & Honest Scope (30s):** Explain CareLink (multi-clinic booking) and state what is *not* implemented (payments, document upload, notifications, MFA).
2. **Architecture (1m):** Cognito (4 role groups) → API Gateway HTTP API (JWT Authorizer) → Lambda (Node.js 22) → DynamoDB single table (provisioned free-tier).
3. **Web — Patient Flow (2m):** Sign in as `patient.one@carelink.demo` → search doctors → pick a slot → book (`PENDING_CONFIRMATION` or `CONFIRMED` if auto-confirm).
4. **Web — Doctor Flow (1m):** Sign in as `dr.arjun@carelink.demo` → confirm appointment.
5. **Web — Concurrency Proof (1m):** Show that the booked slot is now unavailable.
6. **Android App (1m):** Open CareLink APK → sign in → search doctors → view/book/cancel appointment.
7. **Multi-Clinic Isolation (1m):** Show `admin.beta@carelink.demo` (Clinic Beta) cannot access Clinic Alpha appointments (`404 NOT_FOUND`).
8. **Test Output (1m):** Show `pnpm test` (state machine + authz) and `smoke-and-concurrency.ts` (20 parallel requests → 1 winner).
9. **Limitations & Next Steps (1m):** Review `docs/KNOWN_LIMITATIONS.md`.
