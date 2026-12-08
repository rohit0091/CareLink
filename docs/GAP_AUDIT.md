# CareLink Gap Audit (Part 2)

| Requirement | Assignment Ref | Status | Evidence | Marks at Risk |
|---|---|---|---|---|
| Email-OTP login | Cybernetics / COE Auth | **MISSING** | `apps/web/src/app/api/auth/login/route.ts` uses `USER_PASSWORD_AUTH` (email + password) | Auth-model change (prepared in Part 4.4) |
| RBAC (4 roles + tenant isolation) | Cybernetics / COE Auth | **DONE** | `backend/src/middleware/auth.ts` + `backend/tests/authz.test.ts` (4/4) + `smoke-and-concurrency.ts` (403/404) | Low |
| CRUD + pagination/search/filter | Cybernetics / COE Core | **PARTIAL** | `GET /doctors?specialization=` & `GET /appointments` (`Limit: 50`), no cursor pagination yet | Medium |
| 1000 seeded records | Cybernetics / COE Data | **MISSING** | `backend/scripts/seed.ts` seeds 8 users, 2 clinics, 3 doctors | Medium |
| S3 pre-signed upload | Cybernetics / COE Storage (D1) | **MISSING** | Not implemented yet (planned in Part 4.1) | High |
| Real-time status | Cybernetics / COE UX | **MISSING** | Manual refresh / action reload in `apps/web/src/app/dashboard/page.tsx` | Medium |
| Razorpay test mode | Cybernetics / COE Payments (D4) | **MISSING** | Not implemented yet (planned in Part 4.2) | High |
| Notifications (in-app + SES) | Cybernetics / COE Comms | **MISSING** | Not implemented yet (planned in Part 4.3) | Medium |
| Audit log | Cybernetics / COE Security | **MISSING** | Not implemented yet (planned in Part 4.5) | Medium |
| Admin charts (daily + status) | Cybernetics / COE Admin | **MISSING** | `apps/web/src/app/dashboard/page.tsx` has clinic list only | Medium |
| Rate limit + SQLi/XSS tests | Cybernetics / COE Security | **PARTIAL** | Zod `.strict()` rejects unknown fields; no dedicated rate-limit/XSS test suite yet | Medium |
| Offline mobile (view/add/sync) | Cybernetics / COE Mobile | **MISSING** | `apps/mobile/App.tsx` requires network | High |
| Lighthouse > 85 / load < 2s | Cybernetics / COE Perf | **UNVERIFIED** | Not measured yet | Medium |
| >= 40 commits | COE Git hygiene | **PARTIAL** | `git rev-list --count HEAD` = `13` | Low |
| Backend coverage >= 70% | COE Testing | **UNVERIFIED** | `pnpm test` passes (10/10); coverage % not measured yet | Medium |
| Folder structure | COE Repo layout | **DONE** | `apps/web`, `apps/mobile`, `backend`, `packages/shared`, `infra`, `docs` | Low |
| SAM IaC | AWS Serverless | **DONE** | `infra/template.yaml` deployed (`UPDATE_COMPLETE`) | Low |
| `.agents` + history | Agent workflow | **DONE** | `.agents/progress.md`, `.agents/history/decisions.md` | Low |
| Postman collection | API testing | **MISSING** | Not created yet (planned in Part 6) | Low |
| README (arch, <10m, cost, 1-wk) | Documentation | **PARTIAL** | `README.md` has arch + links; missing cost & 1-more-week sections | Low |
| Demo video & Viva docs | Submission | **MISSING** | `docs/DEMO_SCRIPT.md` exists; `docs/VIVA_QA.md` not created yet | Medium |
