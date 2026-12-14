-- ============================================================================
-- 63 KILL SWITCHES — enforce Admin > Settings switches in the database
-- ============================================================================
-- WHY: the app now hides and blocks referral requests, messages and new jobs
-- when their switch is off (src/lib/platformFlags.ts), but a direct API call
-- could still insert rows. These RESTRICTIVE policies close that gap.
-- BEHAVIOUR: a missing setting counts as ON, so nothing changes until an admin
-- turns a switch off. Admins are never blocked. Existing rows are untouched;
-- only new INSERTs are checked.
-- APPLY: staging first. Do not apply to production without owner approval.
-- ROLLBACK: database/rollback/63-kill-switch-enforcement.sql
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.platform_enabled(setting_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT value::text NOT IN ('false', '"false"')
       FROM public.platform_settings
      WHERE key = setting_key
      LIMIT 1),
    true
  );
$$;

REVOKE ALL ON FUNCTION public.platform_enabled(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_enabled(text) TO authenticated;

DROP POLICY IF EXISTS "Kill switch: referral requests" ON public.referrals;
CREATE POLICY "Kill switch: referral requests" ON public.referrals
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR public.platform_enabled('referral_requests_enabled'));

DROP POLICY IF EXISTS "Kill switch: messaging" ON public.messages;
CREATE POLICY "Kill switch: messaging" ON public.messages
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR public.platform_enabled('messaging_enabled'));

DROP POLICY IF EXISTS "Kill switch: job postings" ON public.jobs;
CREATE POLICY "Kill switch: job postings" ON public.jobs
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() OR public.platform_enabled('job_postings_enabled'));

COMMIT;

-- TEST ON STAGING (as a non-admin test user, with the switch OFF):
--   UPDATE platform_settings SET value = 'false' WHERE key = 'messaging_enabled';  -- as admin
--   INSERT INTO messages (...) -- as student: expect "new row violates row-level security policy"
--   UPDATE platform_settings SET value = 'true'  WHERE key = 'messaging_enabled';  -- restore
