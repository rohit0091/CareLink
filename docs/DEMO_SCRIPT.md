# CareLink Mentor Demo Script (10 Minutes)

**Live URLs:**
- **Web App:** https://care-link-web-gamma.vercel.app
- **Android APK:** https://expo.dev/artifacts/eas/RXEC7JY4ohb5nT8P7RWK_MIuMByVZ8enABJehzahlNU.apk

> **Note:** Never store passwords in the repo. Use the synthetic demo accounts from your local `.env.seed.local`: `patient.one@carelink.demo`, `dr.arjun@carelink.demo`, `admin.beta@carelink.demo`.

1. **What Is Not Built (30s):** State honestly that online payments, document upload/scanning, notifications, MFA, offline mobile, and audit charts are **not implemented in this demo**.
2. **Architecture (1m):** Cognito (4 role groups) → API Gateway HTTP API (JWT Authorizer) → Lambda (Node.js 22) → DynamoDB single table (provisioned free-tier). Web on Vercel Hobby, Android via EAS APK.
3. **Web — Patient Flow (2m):** Open `https://care-link-web-gamma.vercel.app`, sign in as `patient.one@carelink.demo`, search doctors, pick a slot, and book.
4. **Web — Doctor Flow (1m):** Sign in as `dr.arjun@carelink.demo` and confirm the appointment.
5. **Web — Concurrency Proof (1m):** Show that the booked slot is now unavailable.
6. **Android App (1m):** Open the CareLink APK, sign in as `patient.one@carelink.demo`, search doctors, and view/book/cancel an appointment.
7. **Multi-Clinic Isolation (1m):** Show `admin.beta@carelink.demo` (Clinic Beta) cannot access Clinic Alpha appointments (`404 NOT_FOUND`).
8. **Test Output (1m):** Show `docs/TEST_RESULTS.md` (`pnpm test` 10/10, `smoke-and-concurrency.ts` 8/8).
9. **Limitations & Next Steps (1m):** Review `docs/KNOWN_LIMITATIONS.md`.
