-- Rollback for database/63-kill-switch-enforcement.sql
-- Effect: switches are enforced in the app only, as before.
BEGIN;
DROP POLICY IF EXISTS "Kill switch: referral requests" ON public.referrals;
DROP POLICY IF EXISTS "Kill switch: messaging" ON public.messages;
DROP POLICY IF EXISTS "Kill switch: job postings" ON public.jobs;
DROP FUNCTION IF EXISTS public.platform_enabled(text);
COMMIT;
