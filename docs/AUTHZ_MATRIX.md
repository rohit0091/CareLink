# CareLink Authorization Matrix

Grounded in `backend/src/middleware/auth.ts`, `backend/tests/authz.test.ts`, and `backend/scripts/smoke-and-concurrency.ts`.

| Endpoint | Unauthenticated | `patient` | `doctor` | `clinic_admin` | `platform_admin` | Cross-Clinic / Other User |
|---|---|---|---|---|---|---|
| `GET /health` | `200` | `200` | `200` | `200` | `200` | N/A |
| `GET/PATCH /me` | `401 AUTH_REQUIRED` | Own only | Own only | Own only | Own only | `404` |
| `GET /doctors`, `GET /clinics` | `401` | `200` | `200` | `200` | `200` | N/A |
| `PUT /doctor/schedule/{clinicId}` | `401` | `403 FORBIDDEN` | Own clinic `200` | `403` | `403` | `404 NOT_FOUND` |
| `POST /appointments` | `401` | `201` | `403` | `403` | `403` | N/A |
| `GET /appointments/{id}` | `401` | Own `200` | Assigned `200` | Own clinic `200` | `200` | `404 NOT_FOUND` |
| `POST /appointments/{id}/confirm\|reject` | `401` | `403` | Assigned `200` | Own clinic `200` | `403` | `404 NOT_FOUND` |
| `POST /appointments/{id}/cancel` | `401` | Own `200` | Assigned `200` | Own clinic `200` | `403` | `404 NOT_FOUND` |
| `POST /appointments/{id}/complete` | `401` | `403` | Assigned `200` | `403` | `403` | `404 NOT_FOUND` |
| `GET/POST /admin/clinics` | `401` | `403` | `403` | `403` | `200/201` | N/A |
| `POST /documents/upload-intents` | `401` | Own `201` | In-clinic `201` | `403` | `403` | `404 NOT_FOUND` |
| `POST /payments/verify-order` | `401` | `200` | `403` | `403` | `403` | N/A |
| `GET /notifications` | `401` | Own `200` | Own `200` | Own `200` | Own `200` | N/A |
