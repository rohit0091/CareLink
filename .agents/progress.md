# CareLink Progress

## RESUME BLOCK
- Current phase / status: **Blocks 0–7 Complete (Tier A MVP Built & Backend Deployed)**
- Last verified command + result:
  - `pnpm test`: 10/10 passed (6 state machine + 4 authz)
  - `npx tsx scripts/smoke-and-concurrency.ts`: 8/8 passed against live AWS API (`1` created, `9` `SLOT_TAKEN`, `10` throttled, `404` cross-clinic)
  - `pnpm --filter @carelink/web build`: Next.js 15.5.29 production build succeeded
- Decisions pending from human: Deploy `apps/web` to Amplify/Vercel and run `eas build --platform android --profile preview` for the APK.
- Next 3 tasks:
  1. Deploy `apps/web` to Vercel Hobby or AWS Amplify Hosting
  2. Run `eas build --platform android --profile preview` in `apps/mobile`
  3. Rehearse 10-minute mentor demo using `docs/DEMO_SCRIPT.md`
- Known broken things: None
