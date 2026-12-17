-- ============================================================================
-- 81. Remove the direct access that 80's functions replace
-- ============================================================================
-- Run only after 80 is applied and the frontend that calls check_invite_code,
-- redeem_invite, screening_rules, record_trust_event and public_jobs is live.
--
--   invites                 nobody can list codes; inviters still see their own
--   increment_invite_uses   no longer callable (any signed-in user could add
--                           uses to any code)
--   screening_criteria      signed-out visitors read nothing; signed-in users
--                           read the questions but not criterion_key,
--                           criterion_value, validation_rules (the scoring)
--   trust_score_adjustments no direct inserts; only record_trust_event
-- Rollback: 81-lock-direct-access-rollback.sql
-- ============================================================================

BEGIN;

DROP POLICY IF EXISTS invites_select_merged ON public.invites;
CREATE POLICY invites_select_own ON public.invites
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = inviter_id);
REVOKE SELECT ON public.invites FROM anon;

REVOKE EXECUTE ON FUNCTION public.increment_invite_uses(text) FROM PUBLIC, anon, authenticated;

REVOKE SELECT ON public.screening_criteria FROM anon, authenticated;
GRANT SELECT (id, job_id, professional_id, criterion_type, name, category, description, weight, is_active, track, version, created_at, updated_at) ON public.screening_criteria TO authenticated;

DROP POLICY IF EXISTS tsa_insert_auth ON public.trust_score_adjustments;
REVOKE INSERT ON public.trust_score_adjustments FROM anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';

SELECT
  has_table_privilege('anon', 'public.invites', 'SELECT') AS anon_reads_invites,
  has_column_privilege('authenticated', 'public.screening_criteria', 'validation_rules', 'SELECT') AS signed_in_reads_rules,
  has_column_privilege('authenticated', 'public.screening_criteria', 'name', 'SELECT') AS signed_in_reads_questions,
  has_table_privilege('authenticated', 'public.trust_score_adjustments', 'INSERT') AS signed_in_inserts_trust,
  has_function_privilege('authenticated', 'public.increment_invite_uses(text)', 'execute') AS signed_in_runs_increment;
