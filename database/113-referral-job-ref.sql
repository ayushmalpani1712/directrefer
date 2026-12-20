BEGIN;

ALTER TABLE public.referrals ADD COLUMN job_ref text;

ALTER TABLE public.referrals ADD CONSTRAINT referrals_job_ref_check
  CHECK (job_ref IS NULL OR job_ref ~ '^[A-Za-z0-9][A-Za-z0-9 ._/#-]{0,39}$');

COMMENT ON COLUMN public.referrals.job_ref IS 'Optional job ID or requisition number from the job posting, given by the requester when the request is sent.';

COMMIT;
