-- Rollback for database/70-email-log.sql
-- Effect: /api/send-email fails its dedupe/rate-limit checks and returns an
-- error, so no referral emails are sent. In-app notifications are unaffected.
BEGIN;
DROP TABLE IF EXISTS public.email_log;
COMMIT;
