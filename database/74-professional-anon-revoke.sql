-- ============================================================================
-- 74. anon: no direct read on profiles_professional
-- ============================================================================
-- Run only after 73 is applied and the frontend that reads
-- professional_public_profiles when signed out is live. Removes the 15-column
-- SELECT grant from 72, so a hidden company can no longer be read with the
-- public key. authenticated and service_role are untouched.
--
-- Side effect: get_referrer_count (SECURITY INVOKER, not used by the app)
-- can no longer be run by anon.
-- Rollback: 74-professional-anon-revoke-rollback.sql (restores 72's grant)
-- ============================================================================

REVOKE ALL ON public.profiles_professional FROM anon;

NOTIFY pgrst, 'reload schema';

SELECT count(*) AS anon_column_grants_left
FROM information_schema.column_privileges
WHERE table_schema = 'public' AND table_name = 'profiles_professional' AND grantee = 'anon';
