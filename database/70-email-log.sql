-- ============================================================================
-- 70 EMAIL LOG — record of referral emails: dedupe, rate limit, audit
-- ============================================================================
-- WHY: api/send-email.js sends referral status and reminder emails through
-- Resend. It records every attempt here to (1) send each status email and
-- each weekly reminder at most once, (2) limit a sender to 20 emails an hour,
-- (3) keep an audit trail. A 'pending' row is claimed before sending, so two
-- simultaneous requests can't both send; a failed send releases the claim. This replaces the old localStorage reminder dedupe.
-- SAFETY: new table only. RLS on with no policies: only the service role
-- (server) reads or writes it. No email addresses or bodies are stored.
-- APPLY: staging first. Do not apply to production without owner approval.
-- ROLLBACK: database/rollback/70-email-log.sql
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_log (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template      text NOT NULL CHECK (template IN ('referral_status', 'referral_reminder')),
  referral_id   uuid REFERENCES public.referrals(id) ON DELETE SET NULL,
  sender_id     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  recipient_id  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  dedupe_key    text NOT NULL,
  status        text NOT NULL CHECK (status IN ('pending', 'sent', 'failed', 'skipped_opt_out')),
  provider_id   text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS email_log_dedupe_once
  ON public.email_log (dedupe_key) WHERE status IN ('pending', 'sent', 'skipped_opt_out');
CREATE INDEX IF NOT EXISTS email_log_sender_recent ON public.email_log (sender_id, created_at DESC);

ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_log FROM anon, authenticated;

COMMIT;

-- VERIFY: as a signed-in test user, SELECT * FROM email_log returns 0 rows
-- (RLS, no policy); the server (service role) can insert and read.
