BEGIN;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'directrefer-daily-referrals';

DROP TRIGGER IF EXISTS trg_1_rate_referrals ON public.referrals;
DROP TRIGGER IF EXISTS trg_1_rate_messages ON public.messages;
DROP TRIGGER IF EXISTS trg_1_rate_conversations ON public.conversations;
DROP TRIGGER IF EXISTS trg_1_rate_reports ON public.reports;
DROP TRIGGER IF EXISTS trg_1_rate_reviews ON public.reviews;
DROP TRIGGER IF EXISTS trg_1_rate_vouches ON public.vouches;

DROP FUNCTION IF EXISTS public.rate_limit_referrals();
DROP FUNCTION IF EXISTS public.rate_limit_messages();
DROP FUNCTION IF EXISTS public.rate_limit_conversations();
DROP FUNCTION IF EXISTS public.rate_limit_reports();
DROP FUNCTION IF EXISTS public.rate_limit_reviews();
DROP FUNCTION IF EXISTS public.rate_limit_vouches();
DROP FUNCTION IF EXISTS public.app_is_privileged_caller();
DROP FUNCTION IF EXISTS public.app_too_often(bigint, integer, text);
DROP FUNCTION IF EXISTS public.run_daily_referral_maintenance();
DROP FUNCTION IF EXISTS public.hook_before_user_created(jsonb);
DROP FUNCTION IF EXISTS public.normalize_email(text);

DROP TABLE IF EXISTS public.blocked_email_domains;

DROP INDEX IF EXISTS public.idx_referrals_requester_created;
DROP INDEX IF EXISTS public.idx_messages_sender_created;
DROP INDEX IF EXISTS public.idx_reports_reporter_created;
DROP INDEX IF EXISTS public.idx_referrals_pending_created;

COMMIT;
