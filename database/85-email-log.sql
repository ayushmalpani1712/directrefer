BEGIN;

CREATE TABLE IF NOT EXISTS public.email_log (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template      text NOT NULL,
  referral_id   uuid REFERENCES public.referrals(id) ON DELETE SET NULL,
  sender_id     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  recipient_id  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  dedupe_key    text NOT NULL,
  status        text NOT NULL CHECK (status IN ('pending', 'sent', 'failed', 'skipped_opt_out')),
  provider_id   text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.email_log DROP CONSTRAINT IF EXISTS email_log_template_check;
ALTER TABLE public.email_log ADD CONSTRAINT email_log_template_check
  CHECK (template IN ('referral_request', 'referral_status', 'referral_reminder'));

CREATE UNIQUE INDEX IF NOT EXISTS email_log_dedupe_once
  ON public.email_log (dedupe_key) WHERE status IN ('pending', 'sent', 'skipped_opt_out');
CREATE INDEX IF NOT EXISTS email_log_sender_recent ON public.email_log (sender_id, created_at DESC);

ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_log FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.email_log TO service_role;

COMMIT;
