# TeleInfo Progress

Last updated: 2026-12-27

## Done
- Public pages, customer portal and business portal.
- Argon2 passwords, Turnstile human check, attempt limits, company-level data filtering.
- Google sign-in for customers (mentor request).
- Deployed on Render with a Neon database: https://teleinfo-pwn7.onrender.com

## Checked
- 25 tests passed on the PC (2026-12-27).
- A login test on the live site was reported working.
- Not every page or feature has been checked on the live site.

## Pending
1. Check each page and both logins on the live site.
2. Further authentication, such as OTP (scope to be agreed with mentor).
3. Mentor's other improvements.

## Notes
- Never retrain or modify backend/CusChurnPred.joblib.
- backend/new_accounts.py deletes hand-made accounts. Do not re-run it casually.
- The free Render plan sleeps after 15 minutes without visitors.
- No git push, database reset or data deletion without approval.
