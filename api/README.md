# DirectRefer server endpoints

Most reads and writes go straight from the browser to Supabase and are guarded by row-level security and database triggers. The Vercel functions in this folder exist only for work that needs a server secret (the Supabase service key, the Resend key or the push keys).

Every endpoint accepts `POST` only. Signed-in endpoints expect `Authorization: Bearer <Supabase access token>`; `_shared/auth.js` checks the token with Supabase before anything else runs.

| Endpoint | Who can call it | What it does |
| --- | --- | --- |
| `/api/send-email` | Signed-in user who is part of the referral | Sends one referral email (`template` + `referral_id`). The template must be on the allow-list and the caller must be the requester or the professional. Respects each recipient's email preferences and logs to `email_log`. |
| `/api/file-url` | Signed-in user | Turns a stored file link into a short-lived signed URL. Resumes: the owner, a professional on a referral from the owner, or a recruiter through an application. Chat files: participants of the conversation the file was sent in. ID cards: the owner or an admin. Rate limited. |
| `/api/forgot-password` | Anyone | Emails a password reset link. Always gives the same reply whether or not the account exists. Limited to 3 per email and 10 per IP per hour, stored in `api_rate_events` (falls back to in-memory limits if that table is missing). |
| `/api/reset-password` | Anyone with a valid reset link | Sets the new password after checking length and known-breached passwords. Rate limited. |
| `/api/work-email-otp` | Signed-in user | Emails a 6-digit code to a company address so a professional can verify where they work. Needs migration 87 (`send_work_email_otp`), `RESEND_API_KEY` and `FROM_EMAIL`. The code is never returned to the browser; the browser confirms it with the `verify_work_email_otp` database function. |
| `/api/delete-account` | Signed-in user | Deletes the caller's account through `delete_my_account`, then removes their files from the resumes, avatars, id-cards and video-interviews buckets. Nothing is removed if the database step fails. |
| `/api/push/send` | Supabase webhook only | Sends web push notifications. Requires `Authorization: Bearer $PUSH_WEBHOOK_SECRET`. |

## Shared code

- `_lib.js` re-exports the helpers below.
- `_shared/auth.js`: `getServiceClient`, `getUserClient`, `authenticate`, `requireRole`, `requireAdmin`.
- `_shared/cors.js`: production origins only; localhost is allowed when `VERCEL_ENV` is not `production`.
- `_shared/rateLimit.js`: durable limits in `api_rate_events` (keys are SHA-256 hashed) plus an in-memory fallback.
- `_shared/response.js`: JSON response helpers.

## Tests

`npx vitest run tests/api` runs the endpoint tests with Supabase and Resend mocked.
