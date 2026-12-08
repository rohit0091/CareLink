# CareLink Progress

## RESUME BLOCK
- Current phase / status: **AP1 Ready (Items 1–10 built & documented; awaiting deploy approval)**
- Last verified command + result: `pnpm test`, `pnpm typecheck`, `pnpm build`, `sam validate --lint`
- Decisions pending from human: `AP1 GO` + rotate Cognito demo passwords + create SSM SecureString for Razorpay
- Next 3 tasks:
  1. Review AP1 & run `sam deploy --no-execute-changeset`
  2. Deploy `sam_template_prod.json` after `AP2 GO`
  3. Re-run live smoke tests
- Known broken things: None
