-- Rollback for migration 97: the pause switches go back to browser-only and live updates are switched off.

BEGIN;

ALTER PUBLICATION supabase_realtime DROP TABLE public.notifications, public.messages, public.referrals;

DROP TRIGGER IF EXISTS trg_0_switch_messages ON public.messages;
DROP TRIGGER IF EXISTS trg_0_switch_jobs ON public.jobs;
DROP TRIGGER IF EXISTS trg_0_switch_referrals ON public.referrals;
DROP FUNCTION IF EXISTS public.enforce_platform_switch();
DROP FUNCTION IF EXISTS public.app_setting_on(text, boolean);

COMMIT;
