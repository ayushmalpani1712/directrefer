-- Migration 97: the admin pause switches are enforced by the database, and live updates are switched on.
-- Written and dry-run, NOT applied.
-- 1. Until now "Referral requests", "Job postings", "Messaging" and "Maintenance mode" in admin
--    settings only hid buttons in the browser. After this the database refuses a new referral
--    request, a new job or a new message while the matching switch is off, or while maintenance
--    mode is on. Admins and server code are not blocked, the same as in the app.
--    A switch that has no stored value counts as on. The helper only answers on or off for a
--    setting, which signed-in users can already read.
-- 2. The app listens for new notifications, new messages and referral changes, but the
--    realtime publication had no tables, so nothing could arrive. This adds the three tables.
--    Each listener still receives only rows the row-level rules let that user read.
-- Rollback: database/97-platform-switches-and-live-updates-rollback.sql

BEGIN;

CREATE OR REPLACE FUNCTION public.app_setting_on(p_key text, p_default boolean)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT coalesce(
    (SELECT CASE
              WHEN s.value IN ('true'::jsonb, '"true"'::jsonb) THEN true
              WHEN s.value IN ('false'::jsonb, '"false"'::jsonb) THEN false
              ELSE NULL
            END
     FROM public.platform_settings s WHERE s.key = p_key),
    p_default);
$$;

REVOKE ALL ON FUNCTION public.app_setting_on(text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.app_setting_on(text, boolean) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_platform_switch()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF public.app_is_privileged() THEN
    RETURN NEW;
  END IF;
  IF public.app_setting_on('maintenance_mode', false) THEN
    RAISE EXCEPTION 'DirectRefer is under maintenance. Please try again shortly.' USING ERRCODE = 'P0001';
  END IF;
  IF NOT public.app_setting_on(TG_ARGV[0], true) THEN
    RAISE EXCEPTION '%', TG_ARGV[1] USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_0_switch_referrals ON public.referrals;
CREATE TRIGGER trg_0_switch_referrals BEFORE INSERT ON public.referrals
  FOR EACH ROW EXECUTE FUNCTION public.enforce_platform_switch(
    'referral_requests_enabled',
    'New referral requests are paused for now. Your existing requests are unaffected.');

DROP TRIGGER IF EXISTS trg_0_switch_jobs ON public.jobs;
CREATE TRIGGER trg_0_switch_jobs BEFORE INSERT ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_platform_switch(
    'job_postings_enabled',
    'Posting new jobs is paused for now. Your existing jobs stay live.');

DROP TRIGGER IF EXISTS trg_0_switch_messages ON public.messages;
CREATE TRIGGER trg_0_switch_messages BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.enforce_platform_switch(
    'messaging_enabled',
    'Messaging is paused for now. You can still read your conversations.');

ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications, public.messages, public.referrals;

COMMIT;
