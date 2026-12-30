BEGIN;

DELETE FROM public.email_log WHERE template = 'new_message';
DROP INDEX IF EXISTS public.email_log_recipient_recent;
ALTER TABLE public.email_log DROP CONSTRAINT IF EXISTS email_log_template_check;
ALTER TABLE public.email_log ADD CONSTRAINT email_log_template_check
  CHECK (template IN ('referral_request', 'referral_status', 'referral_reminder', 'professional_welcome', 'professional_winback'));

COMMIT;
