# CareLink Known Limitations

- **Demo project:** Not certified for clinical, legal, or regulatory use; no real patient data.
- **Concurrency & Free-Tier Throttling:** The live concurrency test (20 parallel bookings for 1 slot) resulted in `1` booked, `9` `SLOT_TAKEN` (409), and `10` requests throttled by the free-tier DynamoDB 5 WCU write limit, with **zero double-bookings**.
- **Hosting Split:** The web app is hosted on **Vercel Hobby** (`https://care-link-web-gamma.vercel.app`), while the API, Cognito, and DynamoDB run on **AWS (`ap-south-1`)**.
- **Mobile Build:** The Android APK is an **EAS preview build**, not a Play Store release.
- **Not Implemented in This Demo:**
  - Online payments (Razorpay test mode) and refunds
  - S3 pre-signed document upload and malware scanning
  - In-app notifications and SES email notifications
  - Email-OTP login / MFA
  - Offline mobile sync
  - Append-only audit log and admin charts
  - Backups/PITR, CloudWatch dashboards/alarms, load tests, and i18n
