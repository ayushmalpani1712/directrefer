BEGIN;

DELETE FROM public.email_log WHERE template = 'getting_started';
ALTER TABLE public.email_log DROP CONSTRAINT IF EXISTS email_log_template_check;
ALTER TABLE public.email_log ADD CONSTRAINT email_log_template_check
  CHECK (template IN ('referral_request', 'referral_status', 'referral_reminder', 'professional_welcome', 'professional_winback', 'new_message', 'request_waiting'));

COMMIT;
