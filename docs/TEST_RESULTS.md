# CareLink Test Results

| Command | Directory | Environment | Result | Relevant output | Known limitation |
|---|---|---|---|---|---|
| `pnpm test` | `F:\CareLink2.0` | Local (Node v24.18.0, Vitest 2.1.9) | **PASS** | `packages/shared`: 6/6 passed; `backend`: 4/4 passed | Unit tests only; no DynamoDB Local integration tests |
| `pnpm typecheck` | `F:\CareLink2.0` | Local (TypeScript 5.7.2) | **PASS** | `shared`, `mobile`, `backend`, `web` all `tsc --noEmit` exited 0 | None |
| `pnpm build` | `F:\CareLink2.0` | Local (esbuild + Next.js 15.5.29) | **PASS** | 5 Lambda bundles built; Next.js `9/9` static pages built | None |
| `npx tsx scripts/smoke-and-concurrency.ts` | `F:\CareLink2.0\backend` | Live AWS (`ap-south-1`, `carelink-dev`) | **PASS** | 8/8 checks: 401 unauth, 403 patient→admin, 20 parallel bookings (1 created, 9 `SLOT_TAKEN`, 10 throttled), 404 cross-clinic, confirm, cancel | 10/20 parallel writes throttled by 5 WCU free-tier limit (0 double-bookings) |
| `eas build:view 24f243d6-2a29-4294-8be0-690a910c73b2` | `F:\CareLink2.0\apps\mobile` | EAS Cloud (`preview` APK) | **PASS** | Status: `finished`, APK: `https://expo.dev/artifacts/eas/RXEC7JY4ohb5nT8P7RWK_MIuMByVZ8enABJehzahlNU.apk` | Not yet installed/tested on a physical Android device |
| `curl.exe -I https://care-link-web-gamma.vercel.app` | Local | Vercel Hobby | **PASS** | `HTTP/1.1 200 OK` (`/` and `/dashboard`) | Hosted on Vercel Hobby, not AWS Amplify |
