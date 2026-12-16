-- ============================================================================
-- 77. Server-side access to private user fields (additive only)
-- ============================================================================
-- Prepares for 78, which stops signed-in users reading other users' email,
-- mobile, work email and ID-card path, and job seekers' screening score,
-- quality tier, screening status and resume text, straight from the tables.
-- This file only ADDS objects; nothing existing changes.
--
--   get_contact_details(uuid[])  contact fields, row by row, only where the
--       caller has a reason to see them:
--         email      self, admin, requester of an accepted referral to that
--                    professional, recruiter who owns a job they applied to,
--                    active member of a company they belong to
--         mobile     self, admin, requester of an accepted referral
--         work_email self, admin
--   my_private_profile()         caller's own users + profiles_job_seeker rows
--                                (verification settings, "download my data")
--   company_find_user_by_email() team invite lookup, company owners and admins
--   admin_users, admin_job_seekers   full rows, empty unless is_admin()
--
-- Ship order: 77 -> deploy frontend that uses these -> 78.
-- Rollback: 77-private-fields-access-rollback.sql
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.get_contact_details(p_ids uuid[])
RETURNS TABLE (id uuid, email text, mobile text, work_email text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH me AS (SELECT auth.uid() AS uid, public.is_admin() AS adm),
  rel AS (
    SELECT u.id, u.email, u.mobile, u.work_email,
      (u.id = me.uid) AS self,
      me.adm AS adm,
      EXISTS (
        SELECT 1 FROM public.referrals r
        WHERE r.requester_id = me.uid AND r.professional_id = u.id AND r.deleted_at IS NULL
          AND r.status::text IN ('accepted', 'referral_submitted', 'application_submitted')
      ) AS referral,
      EXISTS (
        SELECT 1 FROM public.applications a JOIN public.jobs j ON j.id = a.job_id
        WHERE a.candidate_id = u.id AND j.recruiter_id = me.uid AND a.deleted_at IS NULL
      ) AS applicant,
      EXISTS (
        SELECT 1 FROM public.company_members mine
        JOIN public.company_members theirs ON theirs.company_id = mine.company_id
        WHERE mine.user_id = me.uid AND mine.status = 'active'
          AND theirs.user_id = u.id AND theirs.status <> 'removed'
      ) AS teammate
    FROM public.users u, me
    WHERE me.uid IS NOT NULL AND u.id = ANY (p_ids) AND u.deleted_at IS NULL
  )
  SELECT rel.id,
    CASE WHEN self OR adm OR referral OR applicant OR teammate THEN rel.email END,
    CASE WHEN self OR adm OR referral THEN rel.mobile END,
    CASE WHEN self OR adm THEN rel.work_email END
  FROM rel
  WHERE self OR adm OR referral OR applicant OR teammate;
$$;

CREATE OR REPLACE FUNCTION public.my_private_profile()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE WHEN auth.uid() IS NULL THEN NULL ELSE jsonb_build_object(
    'account', (SELECT to_jsonb(u) - 'search_vector' FROM public.users u WHERE u.id = auth.uid()),
    'job_seeker_profile', (SELECT to_jsonb(s) FROM public.profiles_job_seeker s WHERE s.user_id = auth.uid())
  ) END;
$$;

CREATE OR REPLACE FUNCTION public.company_find_user_by_email(p_company uuid, p_email text)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (public.is_company_owner(p_company) OR public.is_admin()) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN (SELECT u.id FROM public.users u
          WHERE lower(u.email) = lower(btrim(p_email)) AND u.deleted_at IS NULL
          LIMIT 1);
END;
$$;

REVOKE ALL ON FUNCTION public.get_contact_details(uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.my_private_profile() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.company_find_user_by_email(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_contact_details(uuid[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.my_private_profile() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.company_find_user_by_email(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE VIEW public.admin_users WITH (security_invoker = false) AS
  SELECT * FROM public.users WHERE public.is_admin();

CREATE OR REPLACE VIEW public.admin_job_seekers WITH (security_invoker = false) AS
  SELECT * FROM public.profiles_job_seeker WHERE public.is_admin();

REVOKE ALL ON public.admin_users, public.admin_job_seekers FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admin_users, public.admin_job_seekers TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';

SELECT p.proname AS object, has_function_privilege('anon', p.oid, 'execute') AS anon_can_run,
       has_function_privilege('authenticated', p.oid, 'execute') AS signed_in_can_run
FROM pg_proc p
WHERE p.pronamespace = 'public'::regnamespace
  AND p.proname IN ('get_contact_details', 'my_private_profile', 'company_find_user_by_email');
