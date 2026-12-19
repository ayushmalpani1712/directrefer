-- Migration 101: let a referral request carry a link to the job posting.
-- Adds one optional column. Existing rows keep NULL. No data is changed.
-- Only web links are accepted. The existing guard trigger (guard_referrals)
-- already refuses any change to this column after the request is sent.
BEGIN;

ALTER TABLE public.referrals ADD COLUMN job_url text;

ALTER TABLE public.referrals ADD CONSTRAINT referrals_job_url_check
  CHECK (
    job_url IS NULL
    OR (char_length(job_url) <= 2000 AND job_url ~* '^https?://[^[:space:]<>"]+$')
  );

COMMENT ON COLUMN public.referrals.job_url IS 'Optional link to the job posting, given by the requester when the request is sent.';

COMMIT;
