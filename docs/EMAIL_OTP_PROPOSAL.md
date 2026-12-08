# Email-OTP Login Proposal (Part 4.4 — Auth-Model Change)

- **Current State:** `UserPool` in `infra/template.yaml` uses `USER_PASSWORD_AUTH` (email + password).
- **Proposed Change:** Enable Cognito `EMAIL_OTP` via `SignInPolicy: { AllowedFirstAuthFactors: ["PASSWORD", "EMAIL_OTP"] }` (requires Cognito Essentials tier; verify free-tier MAU allowance before enabling).
- **Status:** Proposal only — live Cognito User Pool is **not** modified until **AP3 GO**.
