---
name: verify
description: How to verify a DirectRefer change at runtime (build, serve, sign in with the test accounts, drive the browser or the API).
---

# Verifying DirectRefer changes

The only Supabase project is production. Read freely; never write test data without the owner's approval.

## Handles

- Local build: `npm run build`, then serve `dist` on port 4173 with any static server that falls back to `index.html`. The local build talks to the production database.
- Live site: https://www.directrefer.in (Vercel deploys `main`).
- Test accounts: `e2e/.env.test.local` holds `E2E_STUDENT_*`, `E2E_PROFESSIONAL_*`, `E2E_RECRUITER_*`. There is no admin test account, so admin screens cannot be driven.
- Browser: Playwright from the repo's `@playwright/test`. On `/login`, click "Reject" on the cookie banner, fill email and password, click the role label ("Job Seeker", "Professional" or "Recruiter"), then submit.
- In Git Bash, call node with `MSYS_NO_PATHCONV=1` when passing `/route` arguments.

## Flows worth driving

- Screening: `/job-seeker/screening/<jobId>` and `/job-seeker/screening-results/<jobId>`. An unknown id shows "Job not found". To see states that need a review, rewrite the `**/rest/v1/screening_attempts*` GET response with `page.route`; nothing is written.
- Realtime referral notices: use `page.routeWebSocket(/realtime\/v1\/websocket/)` with `connectToServer()`, read the join reply for topic `realtime:realtime-referrals` to get the subscription id whose filter starts `requester_id=eq.`, then send the page a `postgres_changes` frame (array format `[null, null, topic, 'postgres_changes', { data, ids: [id] }]`). Stub `Notification` and `ServiceWorkerRegistration.prototype.showNotification` in `addInitScript` to count notifications.
- Password reset limits: POST `/api/forgot-password` with a made-up `@example.com` address. No account means no email is sent. Limits per hour: 10 per network address, 3 per network address and email, 6 per email. Hitting them blocks your own network address for an hour.

## Do not drive live

- `/api/delete-account` with a valid token: it deletes the account. Probe only the refusals (no token, bad token, GET).
- Anything that creates referrals, jobs, applications or reviews.
