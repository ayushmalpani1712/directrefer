BEGIN;

ALTER TABLE public.referrals DROP CONSTRAINT IF EXISTS referrals_job_ref_check;
ALTER TABLE public.referrals DROP COLUMN IF EXISTS job_ref;

COMMIT;
