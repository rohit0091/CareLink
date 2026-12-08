# CareLink AWS Cost Estimate (`ap-south-1` Mumbai)

- **DynamoDB:** Provisioned `5 RCU / 5 WCU` × 4 (Table + 3 GSIs) = `20 RCU / 20 WCU` total (within AWS Always-Free `25 RCU / 25 WCU`).
- **Lambda + API Gateway HTTP API + Cognito:** Within AWS Free Tier for demo traffic.
- **CloudWatch Logs:** 7-day retention on all Lambda log groups.
- **Web Hosting:** Vercel Hobby (`$0/month`).
- **Mobile Builds:** Expo EAS Free tier (`$0/month`).
- **Budget Tripwire:** AWS Budget alert configured at `$0.01/month`.
