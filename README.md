# CareLink — Healthcare Appointment & Digital Care Platform (Portfolio Demo)

> **Disclaimer:** CareLink is a software engineering project and portfolio demo. It is **NOT** certified for clinical, legal, security, or regulatory use. Never use real patient data.
>
> **Emergency Notice:** In an emergency, call your local emergency number. CareLink is not an emergency service.

## Live Demo
- **Web App (Vercel Hobby):** https://care-link-web-gamma.vercel.app
- **Android APK (EAS Preview Build):** https://expo.dev/artifacts/eas/RXEC7JY4ohb5nT8P7RWK_MIuMByVZ8enABJehzahlNU.apk

## Architecture
- **Web (`apps/web`):** Next.js App Router + Tailwind CSS + BFF `HttpOnly; Secure; SameSite` cookie auth (no `localStorage`). Hosted on Vercel Hobby (AWS Amplify migration deferred).
- **Mobile (`apps/mobile`):** Expo (React Native) Android app + `expo-secure-store`.
- **Backend (`backend`):** AWS Lambda (Node.js 22.x) + API Gateway HTTP API + Cognito JWT Authorizer + DynamoDB single table (provisioned 20 RCU/WCU total, within AWS always-free tier) + S3 private bucket (pre-signed URLs).
- **Shared (`packages/shared`):** Zod schemas, error codes, and 100% unit-tested appointment state machine.
- **Deviation from COE (Multer):** Uses **S3 pre-signed URLs** instead of Multer for serverless compatibility (documented in `.agents/history/decisions.md`).

## Run Locally in < 10 Minutes
```bash
pnpm install
pnpm build
pnpm test
# Set DEMO_SEED_PASSWORD in your local shell before running seed/smoke scripts:
# $env:DEMO_SEED_PASSWORD="<your-local-password>"
pnpm --filter @carelink/web dev
```

## AWS Cost
- Designed for **AWS Free Tier** (`ap-south-1`): DynamoDB Provisioned (5 RCU/5 WCU × 4 = 20 total ≤ 25 free), Lambda, HTTP API, Cognito, S3, CloudWatch Logs (7-day retention). Budget alert set at `$0.01/month`.

## "1-More-Week" Roadmap
- Deploy `sam_template_prod.json` (S3 uploads, Razorpay test-mode, notifications), add DynamoDB Local integration tests, offline mobile SQLite sync, and CloudWatch alarms.

## Known Limitations
See [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md).
