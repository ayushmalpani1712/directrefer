-- Rollback for migration 93: puts the read policies back as they were before it.

BEGIN;

DROP POLICY IF EXISTS trust_scores_select_anon_shown ON public.trust_scores;

ALTER POLICY trust_scores_select_merged ON public.trust_scores TO public;

ALTER POLICY profile_skills_select_scoped ON public.profile_skills TO public;

COMMIT;
