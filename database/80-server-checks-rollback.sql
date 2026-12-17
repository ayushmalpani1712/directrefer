-- Rollback for 80. Run 81's rollback first if 81 was applied.
-- invite_redemptions and the ref_id column are kept (dropping them would
-- delete data); remove them by hand only if they are empty.
DROP VIEW IF EXISTS public.public_jobs;
DROP FUNCTION IF EXISTS public.record_trust_event(text, uuid);
DROP FUNCTION IF EXISTS public.screening_rules();
DROP FUNCTION IF EXISTS public.redeem_invite(text);
DROP FUNCTION IF EXISTS public.check_invite_code(text);
NOTIFY pgrst, 'reload schema';
