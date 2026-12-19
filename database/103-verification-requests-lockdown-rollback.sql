-- Rollback for migration 103. Restores the old permissions. This reopens the
-- verification bypass, so only use it if the lockdown breaks something.
BEGIN;

DROP TRIGGER IF EXISTS trg_0_verification_requests_guard ON public.verification_requests;
DROP FUNCTION IF EXISTS public.guard_verification_requests();
REVOKE ALL ON public.verification_requests FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.verification_requests TO authenticated;
GRANT SELECT ON public.verification_requests TO anon;

COMMIT;
