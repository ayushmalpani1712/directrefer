-- Migration 95: close direct profile reads (part B, restrictive). APPLIED to production 2026-12-18 (backup Documents\DirectRefer-backups\2026-12-18\before-95-policies.json and before-95-grants.json).
-- Apply only after migration 94 is applied AND the app version that reads
-- professional_directory and seeker_resume_paths is live.
-- 1. Job seeker profiles: a visitor who is not signed in reads none. A signed-in
--    user reads a profile only if it is their own, they are an admin, the job
--    seeker sent them a request or applied to their job, or "Open to work" is on
--    and the reader is a professional or recruiter.
-- 2. The resume path column is no longer readable from the table by anyone but
--    server code; it is served by seeker_resume_paths.
-- 3. Professional profiles: the table is readable only by its owner and admins.
--    Everyone else reads professional_directory (signed in) or
--    professional_public_profiles (not signed in).
-- 4. Recruiter profiles: a visitor who is not signed in reads none.
-- Rollback: database/95-profile-read-lockdown-rollback.sql

BEGIN;

DROP POLICY IF EXISTS profiles_job_seeker_select_public ON public.profiles_job_seeker;
CREATE POLICY profiles_job_seeker_select_scoped ON public.profiles_job_seeker
  FOR SELECT TO authenticated
  USING (
    public.app_seeker_link(user_id)
    OR (is_open_to_work IS TRUE
        AND public.my_role() IN ('professional'::public.user_role, 'recruiter'::public.user_role))
  );

REVOKE SELECT ON public.profiles_job_seeker FROM anon;
REVOKE SELECT (resume_url) ON public.profiles_job_seeker FROM authenticated;

DROP POLICY IF EXISTS "Professional profiles publicly readable_scoped" ON public.profiles_professional;
CREATE POLICY profiles_professional_select_own ON public.profiles_professional
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin());

REVOKE SELECT ON public.profiles_recruiter FROM anon;
ALTER POLICY profiles_recruiter_select_public ON public.profiles_recruiter TO authenticated;

COMMIT;
