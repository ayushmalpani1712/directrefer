-- Migration 93: close two more anonymous reads. APPLIED to production 2026-12-18 (backup Documents\DirectRefer-backups\2026-12-18\before-93-policies.json).
-- 1. profile_skills: a visitor who is not signed in could read every user's
--    skills. No signed-out page uses them, so such a visitor now reads none.
-- 2. trust_scores: a visitor who is not signed in could read every trust score.
--    Now they can read only the scores of professionals shown on Find, which
--    keeps the trust badge on public professional profiles.
-- Signed-in users, admins and server code read the same rows as before.
-- Grants and the write policies are unchanged.
-- Rollback: database/93-anon-trust-skills-reads-rollback.sql

BEGIN;

ALTER POLICY profile_skills_select_scoped ON public.profile_skills TO authenticated;

ALTER POLICY trust_scores_select_merged ON public.trust_scores TO authenticated;

CREATE POLICY trust_scores_select_anon_shown ON public.trust_scores
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.professional_public_profiles v
      WHERE v.user_id = trust_scores.user_id
    )
  );

COMMIT;
