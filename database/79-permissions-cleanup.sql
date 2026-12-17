-- ============================================================================
-- 79. Permission tidy-up (no app code depends on what is removed)
-- ============================================================================
-- 1. Signed-out visitors (anon) lose INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/
--    TRIGGER on every public table and view. Row rules already blocked these
--    writes; this removes the second line that was missing. The one write a
--    signed-out visitor needs, the error log, is granted back.
-- 2. Signed-in users (authenticated) lose TRUNCATE/REFERENCES/TRIGGER, which
--    the API never uses. Their SELECT/INSERT/UPDATE/DELETE are untouched.
-- 3. SECURITY DEFINER functions stop being callable by signed-out visitors.
--    Signed-in users keep the ones the app or row rules use; trigger
--    functions are not callable by anyone directly (triggers still fire:
--    Postgres checks EXECUTE on a trigger function only when the trigger is
--    created).
-- 4. Five functions get a fixed search_path.
-- Rollback: 79-permissions-cleanup-rollback.sql
-- ============================================================================

BEGIN;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM anon;
GRANT INSERT ON public.error_logs TO anon;

REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM authenticated;

REVOKE EXECUTE ON FUNCTION public.app_recalc_trust(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.can_vouch(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.create_vouch(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.mark_referral_proven(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.my_role() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.remove_vouch(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_recalc_trust(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_vouch(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_vouch(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mark_referral_proven(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.my_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.remove_vouch(uuid) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.app_trg_recalc_profiles() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.app_trg_recalc_referrals() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.app_trg_recalc_users() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.app_trg_recalc_vouches() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_single_active_profile() FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.assign_quality_tier() SET search_path = public, pg_temp;
ALTER FUNCTION public.jobs_stage_status_sync() SET search_path = public, pg_temp;
ALTER FUNCTION public.jobs_status_transition() SET search_path = public, pg_temp;
ALTER FUNCTION public.mig29_diag() SET search_path = public, pg_temp;
ALTER FUNCTION public.update_updated_at() SET search_path = public, pg_temp;

COMMIT;

NOTIFY pgrst, 'reload schema';

SELECT
  (SELECT count(*) FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p','v','m')
     AND (has_table_privilege('anon', c.oid, 'INSERT') OR has_table_privilege('anon', c.oid, 'UPDATE') OR has_table_privilege('anon', c.oid, 'DELETE'))) AS anon_writable_tables,
  (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef AND has_function_privilege('anon', p.oid, 'execute')) AS anon_definer_functions,
  (SELECT count(*) FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proconfig IS NULL
     AND p.proname IN ('assign_quality_tier','jobs_stage_status_sync','jobs_status_transition','mig29_diag','update_updated_at')) AS unpinned_search_path;
