BEGIN;

ALTER TABLE public.email_log DROP CONSTRAINT IF EXISTS email_log_template_check;
ALTER TABLE public.email_log ADD CONSTRAINT email_log_template_check
  CHECK (template IN ('referral_request', 'referral_status', 'referral_reminder', 'professional_welcome', 'professional_winback', 'new_message'));
CREATE INDEX IF NOT EXISTS email_log_recipient_recent ON public.email_log (recipient_id, created_at DESC);

COMMIT;
