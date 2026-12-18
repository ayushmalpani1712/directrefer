-- Migration 96: signed-in users can no longer list every account. Written and dry-run, NOT applied.
-- Until now any signed-in user could read the name, role, city and status of all users,
-- from the users table and from the public_profiles view.
-- After this a signed-in user reads another account only when one of these is true:
--   it is their own, or they are an admin;
--   the account is a professional shown in search;
--   the two share a referral request, a conversation, a match, a company team,
--   a job application or a screening attempt;
--   the account is the recruiter of a job that is active or paused;
--   the account is a job seeker with "Open to work" on and the reader is a professional or recruiter.
-- Visitors who are not signed in are unchanged (shown professionals only, through the views).
-- app_can_see_user is callable by visitors who are not signed in because the public_profiles
-- view names it; for them it always answers false.
-- The slug trigger now runs with owner rights so a new account still gets a unique slug.
-- Rollback: database/96-user-read-scope-rollback.sql

BEGIN;

CREATE OR REPLACE FUNCTION public.app_can_see_user(p_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    p_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (SELECT 1 FROM public.profiles_professional p
               WHERE p.user_id = p_id AND p.show_on_find IS NOT FALSE)
    OR EXISTS (SELECT 1 FROM public.referrals r
               WHERE r.deleted_at IS NULL
                 AND ((r.requester_id = auth.uid() AND r.professional_id = p_id)
                   OR (r.professional_id = auth.uid() AND r.requester_id = p_id)))
    OR EXISTS (SELECT 1 FROM public.conversations c
               WHERE (c.user_a_id = auth.uid() AND c.user_b_id = p_id)
                  OR (c.user_b_id = auth.uid() AND c.user_a_id = p_id))
    OR EXISTS (SELECT 1 FROM public.matches m
               WHERE (m.candidate_id = auth.uid() AND m.professional_id = p_id)
                  OR (m.professional_id = auth.uid() AND m.candidate_id = p_id))
    OR EXISTS (SELECT 1 FROM public.company_members a
               JOIN public.company_members b ON b.company_id = a.company_id
               WHERE a.user_id = auth.uid() AND b.user_id = p_id)
    OR EXISTS (SELECT 1 FROM public.jobs j
               WHERE j.recruiter_id = p_id AND j.deleted_at IS NULL
                 AND j.stage IN ('active'::public.job_stage, 'paused'::public.job_stage))
    OR EXISTS (SELECT 1 FROM public.applications a
               JOIN public.jobs j ON j.id = a.job_id
               WHERE (a.candidate_id = p_id AND j.recruiter_id = auth.uid())
                  OR (a.candidate_id = auth.uid() AND j.recruiter_id = p_id))
    OR EXISTS (SELECT 1 FROM public.screening_attempts s
               LEFT JOIN public.jobs j ON j.id = s.job_id
               LEFT JOIN public.screening_criteria k ON k.id = s.criteria_id
               WHERE (s.candidate_id = p_id AND (j.recruiter_id = auth.uid() OR k.professional_id = auth.uid()))
                  OR (s.candidate_id = auth.uid() AND (j.recruiter_id = p_id OR k.professional_id = p_id OR s.reviewed_by = p_id)))
    OR (public.my_role() IN ('professional'::public.user_role, 'recruiter'::public.user_role)
        AND EXISTS (SELECT 1 FROM public.profiles_job_seeker s
                    WHERE s.user_id = p_id AND s.is_open_to_work IS TRUE))
  );
$$;

REVOKE ALL ON FUNCTION public.app_can_see_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.app_can_see_user(uuid) TO anon, authenticated, service_role;

ALTER FUNCTION public.auto_assign_slug() SECURITY DEFINER;

DROP POLICY IF EXISTS users_select_public ON public.users;
CREATE POLICY users_select_scoped ON public.users
  FOR SELECT TO authenticated
  USING (public.app_can_see_user(id));

CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  u.id,
  u.full_name,
  u.slug,
  u.avatar_url,
  u.city,
  u.state,
  u.country,
  NULL::text AS linkedin,
  u.banner_theme,
  u.verified,
  u.professional_verified,
  u.work_email_verified,
  u.linkedin IS NOT NULL AND btrim(u.linkedin) <> ''::text AS has_linkedin
FROM public.users u
WHERE u.deleted_at IS NULL
  AND CASE CURRENT_USER
        WHEN 'anon'::name THEN EXISTS (SELECT 1 FROM public.profiles_professional p
                                       WHERE p.user_id = u.id AND p.show_on_find IS NOT FALSE)
        WHEN 'authenticated'::name THEN public.app_can_see_user(u.id)
        ELSE true
      END;

COMMIT;
