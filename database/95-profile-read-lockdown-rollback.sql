-- Rollback for migration 95: puts the read policies and grants back as they were before it.

BEGIN;

ALTER POLICY profiles_recruiter_select_public ON public.profiles_recruiter TO public;
GRANT SELECT (user_id, benefits, hiring_department, company_website, company_size, company_name, office_locations, company_description)
  ON public.profiles_recruiter TO anon;

DROP POLICY IF EXISTS profiles_professional_select_own ON public.profiles_professional;
CREATE POLICY "Professional profiles publicly readable_scoped" ON public.profiles_professional
  FOR SELECT TO public
  USING (user_id IS NOT NULL);

GRANT SELECT (resume_url) ON public.profiles_job_seeker TO authenticated;
GRANT SELECT (work_preference, why_me, website, is_open_to_work, headline, github_url, experience_years, experience, education, certifications, achievements, user_id, skills, projects, preferred_role, portfolio_url, notice_period)
  ON public.profiles_job_seeker TO anon;

DROP POLICY IF EXISTS profiles_job_seeker_select_scoped ON public.profiles_job_seeker;
CREATE POLICY profiles_job_seeker_select_public ON public.profiles_job_seeker
  FOR SELECT TO public
  USING (true);

COMMIT;
