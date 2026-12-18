-- Migration 94: read helpers for profile privacy (part A, additive). Written and dry-run, NOT applied.
-- Adds two things and takes nothing away, so the live app keeps working unchanged:
-- 1. professional_directory: the view signed-in users read professionals through.
--    It leaves out professionals who switched off "Show in search results"
--    (unless you are that professional, an admin, or you sent them a request),
--    blanks company_name and experience for professionals who hide their company
--    (unless you are that professional, an admin, or they accepted your request),
--    and never returns work_email.
-- 2. seeker_resume_paths(ids): returns a job seeker's resume path only to that
--    job seeker, an admin, a professional they sent a request to, or a recruiter
--    whose job they applied to.
-- Migration 95 then closes the direct table reads.
-- Rollback: database/94-profile-read-helpers-rollback.sql

BEGIN;

CREATE OR REPLACE FUNCTION public.app_pro_link(p_pro uuid, p_accepted_only boolean)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    auth.uid() = p_pro
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.referrals r
      WHERE r.requester_id = auth.uid()
        AND r.professional_id = p_pro
        AND r.deleted_at IS NULL
        AND (NOT p_accepted_only
             OR r.status IN ('accepted', 'referral_submitted', 'application_submitted'))
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.app_seeker_link(p_seeker uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    auth.uid() = p_seeker
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.referrals r
      WHERE r.requester_id = p_seeker
        AND r.professional_id = auth.uid()
        AND r.deleted_at IS NULL
    )
    OR EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.candidate_id = p_seeker
        AND j.recruiter_id = auth.uid()
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.seeker_resume_paths(p_ids uuid[])
RETURNS TABLE (user_id uuid, resume_url text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT s.user_id, s.resume_url
  FROM public.profiles_job_seeker s
  WHERE s.user_id = ANY (p_ids)
    AND s.resume_url IS NOT NULL
    AND public.app_seeker_link(s.user_id);
$$;

REVOKE ALL ON FUNCTION public.app_pro_link(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.app_seeker_link(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.seeker_resume_paths(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_pro_link(uuid, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.app_seeker_link(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.seeker_resume_paths(uuid[]) TO authenticated, service_role;

CREATE OR REPLACE VIEW public.professional_directory
WITH (security_invoker = false, security_barrier = true) AS
SELECT
  p.user_id,
  CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
       THEN NULL::text ELSE p.company_name END AS company_name,
  p.job_title,
  p.department,
  p.years_experience,
  p.open_for_referrals,
  p.referral_capacity,
  p.referrals_used,
  p.referral_policy,
  p.bio,
  p.skills,
  p.response_rate,
  p.avg_reply_hours,
  p.success_rate,
  p.rating,
  p.review_count,
  p.github_url,
  p.open_positions,
  p.is_open_to_work,
  p.college,
  p.banner_style,
  p.show_on_find,
  p.avatar_color,
  p.capacity_reset_at,
  p.profile_completeness,
  p.deleted_at,
  p.updated_at,
  p.hide_company,
  p.languages,
  CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
       THEN NULL::jsonb ELSE p.experience END AS experience
FROM public.profiles_professional p
WHERE p.user_id IS NOT NULL
  AND auth.uid() IS NOT NULL
  AND (p.show_on_find IS NOT FALSE OR public.app_pro_link(p.user_id, false));

REVOKE ALL ON public.professional_directory FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.professional_directory TO authenticated, service_role;

COMMIT;
