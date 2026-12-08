# CareLink — Healthcare Appointment & Digital Care Platform (Portfolio Demo)

> **Disclaimer:** CareLink is a software engineering project and portfolio demo. It is **NOT** certified for clinical, legal, security, or regulatory use. Never use real patient data.
>
> **Emergency Notice:** In an emergency, call your local emergency number. CareLink is not an emergency service.

## Architecture
- **Monorepo (`pnpm` workspaces):**
  - `packages/shared`: Zod schemas, error codes, and 100% unit-tested appointment state machine.
  - `backend`: AWS Lambda (Node.js 22.x) + API Gateway HTTP API + Cognito JWT Authorizer + DynamoDB single table (provisioned 20 RCU/WCU total, within AWS always-free tier).
  - `apps/web`: Next.js App Router + Tailwind CSS + BFF `HttpOnly; Secure; SameSite` cookie auth (no `localStorage`).
  - `apps/mobile`: Expo (React Native) Android app + `expo-secure-store`.
  - `infra`: AWS SAM template (`carelink-dev` in `ap-south-1`).

## Live Demo
- **Web App (Vercel):** https://care-link-web-gamma.vercel.app
- **Android APK (EAS Preview Build):** https://expo.dev/accounts/theslayer007/projects/carelink-demo/builds/24f243d6-2a29-4294-8be0-690a910c73b2

## Deployed Endpoints (`ap-south-1`)
- **API Base URL:** `https://drsljz2koi.execute-api.ap-south-1.amazonaws.com/v1`
- **Cognito User Pool:** `ap-south-1_t18AagMJm`
- **DynamoDB Table:** `carelink-dev-data`

## Commands
```bash
pnpm install
pnpm build
pnpm typecheck
pnpm test
```

## Known Limitations
See [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md).
