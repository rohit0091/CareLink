# CareLink Viva Q&A (Grounded in Repo)

1. **How do you prevent double-booking?**
   `TransactWriteCommand` in `backend/src/handlers/appointments.ts` writes `DOCTOR#<id>#<date>/SLOT#<startUtc>` with `ConditionExpression: "attribute_not_exists(PK)"`. Verified by `backend/scripts/smoke-and-concurrency.ts` (20 parallel requests → 1 winner).
2. **How is multi-clinic isolation enforced?**
   `requireClinicScope()` in `backend/src/middleware/auth.ts` checks DynamoDB `MEMBER#<clinicId>` items and returns `404 NOT_FOUND` (not `403`) for out-of-scope clinics.
3. **Why HttpOnly cookies instead of `localStorage` on web?**
   Next.js BFF routes (`apps/web/src/app/api/auth/*`) store `cl_id_token` in `HttpOnly; SameSite=Lax` cookies so XSS cannot steal tokens.
4. **Why S3 pre-signed URLs instead of Multer?**
   API Gateway + Lambda has payload limits and stateless execution; pre-signed URLs (`backend/src/handlers/documents.ts`) upload directly to private S3.
