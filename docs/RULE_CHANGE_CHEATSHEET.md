# CareLink Rule Change Cheatsheet

| Business Rule | File to Edit | Test to Re-Run |
|---|---|---|
| Appointment state transitions | `packages/shared/src/stateMachine.ts` | `pnpm --filter @carelink/shared test` |
| Max upload size / allowed MIME | `backend/src/handlers/documents.ts` | `pnpm --filter @carelink/backend test` |
| Role / clinic scope rules | `backend/src/middleware/auth.ts` | `backend/tests/authz.test.ts` |
| DynamoDB table / GSIs | `infra/sam_template_prod.json` | `sam validate --lint --template-file sam_template_prod.json` |
