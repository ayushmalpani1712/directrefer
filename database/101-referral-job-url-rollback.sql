-- Rollback for migration 101. Removes the column, and with it any job links
-- saved since the migration. Roll the app back first, because the newer app
-- reads this column.
BEGIN;

ALTER TABLE public.referrals DROP CONSTRAINT IF EXISTS referrals_job_url_check;
ALTER TABLE public.referrals DROP COLUMN IF EXISTS job_url;

COMMIT;
