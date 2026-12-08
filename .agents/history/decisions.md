# CareLink Architecture Decision Records (ADRs)

## Phase 0 Locked Decisions (from `.agents/today.md`)
- **Tenancy**: Multi-clinic with tenant isolation (`clinicId` on all clinic-owned items; cross-clinic access returns `404`).
- **Platforms**: Web (Next.js App Router) + Android (Expo React Native). English only for today.
- **AWS Region & Budget**: `ap-south-1` (Mumbai), user-owned account, budget alert `$0.01/month`, **free-tier services only**.
- **Payments**: Not in today's core (Razorpay test mode is Tier B stretch only).

## ADRs
| Decision | Chosen | Alternative | Reason | Revisit when |
|---|---|---|---|---|
| Monorepo | `pnpm` workspaces | npm workspaces / Turborepo | Fast, strict dependency isolation, `packages/shared` as single source of truth | If team switches package managers |
| Backend compute | One Lambda per route group (Node.js 22.x LTS) | One Lambda per route | Faster SAM deploy & fewer cold-start artifacts for 1-day deadline | If route groups grow large |
| Database | Single DynamoDB table, **PROVISIONED** (5 RCU / 5 WCU, ≤ 3 GSIs) | On-demand DynamoDB | Always-free tier covers 25 RCU/25 WCU provisioned; on-demand is not covered | Production / variable traffic |
| Web Auth | Next.js BFF route handlers + `HttpOnly; Secure; SameSite` cookies | `localStorage` tokens | Prevents XSS token theft; required by security baseline | Never (`localStorage` forbidden) |
| Mobile Auth | Cognito SDK + `expo-secure-store` | AsyncStorage | Encrypted device storage for tokens | Never |
| Booking | Conditional `PutItem` (`attribute_not_exists`) in `TransactWriteItems` | Pre-created slot items / `HELD` state | Prevents double-booking without payment hold timer today | When payments (Tier B/v1.1) are added |
| Shared package for EAS | Keep `dist` + `eas-build-post-install`: `pnpm --filter @carelink/shared build` | Point `main` to `src/` | Keeps strict TS build for backend/web while ensuring EAS builds `@carelink/shared` before Metro bundles | If Metro monorepo config is later customized |
