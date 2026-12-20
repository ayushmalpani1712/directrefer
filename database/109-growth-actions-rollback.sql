BEGIN;

CREATE OR REPLACE FUNCTION public.admin_growth_stats() RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_out jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only' USING ERRCODE = '42501';
  END IF;

  WITH real_users AS (
    SELECT u.id, u.role::text AS role, u.created_at, u.last_login_at, u.full_name, u.city, u.linkedin, u.professional_verified
      FROM public.users u
     WHERE NOT u.is_demo AND u.deleted_at IS NULL AND u.email !~* '(e2e|@example\.|mailinator)' AND u.role::text <> 'admin'
  ),
  pro AS (
    SELECT r.id, r.created_at, r.last_login_at, r.professional_verified,
           (COALESCE(r.full_name, '') <> '')::int
         + (COALESCE(p.company_name, '') <> '')::int
         + (COALESCE(p.job_title, '') <> '')::int
         + (COALESCE(p.bio, '') <> '')::int
         + (COALESCE(array_length(p.skills, 1), 0) > 0)::int
         + (COALESCE(p.years_experience, 0) > 0)::int
         + (COALESCE(r.city, '') <> '')::int
         + (COALESCE(r.linkedin, '') <> '')::int
         + (jsonb_typeof(p.experience) = 'array' AND jsonb_array_length(p.experience) > 0)::int
         + (COALESCE(p.college, '') <> '')::int AS filled,
           COALESCE(p.company_name, '') <> '' AND COALESCE(p.job_title, '') <> '' AS has_job,
           COALESCE(array_length(p.skills, 1), 0) > 0 AS has_skills,
           COALESCE(p.open_for_referrals, false) AS open,
           EXISTS (SELECT 1 FROM public.referrals f WHERE f.professional_id = r.id) AS asked
      FROM real_users r LEFT JOIN public.profiles_professional p ON p.user_id = r.id
     WHERE r.role = 'professional'
  ),
  seeker AS (
    SELECT r.id,
           (COALESCE(r.full_name, '') <> '')::int
         + (COALESCE(s.headline, '') <> '')::int
         + (COALESCE(r.city, '') <> '')::int
         + (COALESCE(array_length(s.skills, 1), 0) > 0)::int
         + (s.resume_url IS NOT NULL)::int
         + (jsonb_typeof(s.experience) = 'array' AND jsonb_array_length(s.experience) > 0)::int
         + (jsonb_typeof(s.education) = 'array' AND jsonb_array_length(s.education) > 0)::int AS filled,
           s.resume_url IS NOT NULL AS has_resume,
           COALESCE(array_length(s.skills, 1), 0) > 0 AS has_skills,
           EXISTS (SELECT 1 FROM public.referrals f WHERE f.requester_id = r.id) AS asked
      FROM real_users r LEFT JOIN public.profiles_job_seeker s ON s.user_id = r.id
     WHERE r.role = 'job_seeker'
  ),
  sf AS (
    SELECT COALESCE(role, 'unknown') AS role, kind, count(*) AS n
      FROM public.site_events
     WHERE kind LIKE 'smartfill_%' AND created_at >= now() - interval '30 days'
     GROUP BY 1, 2
  )
  SELECT jsonb_build_object(
    'generated_at', now(),
    'roles', COALESCE((SELECT jsonb_agg(jsonb_build_object('role', role, 'total', n, 'last_7', n7, 'last_30', n30, 'returned', back) ORDER BY n DESC)
      FROM (SELECT role, count(*) AS n,
                   count(*) FILTER (WHERE created_at >= now() - interval '7 days') AS n7,
                   count(*) FILTER (WHERE created_at >= now() - interval '30 days') AS n30,
                   count(*) FILTER (WHERE last_login_at::date > created_at::date) AS back
              FROM real_users GROUP BY 1) x), '[]'::jsonb),
    'weeks', COALESCE((SELECT jsonb_agg(jsonb_build_object('week', wk, 'professionals', pros, 'job_seekers', seekers, 'recruiters', recs) ORDER BY wk)
      FROM (SELECT to_char(date_trunc('week', created_at AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD') AS wk,
                   count(*) FILTER (WHERE role = 'professional') AS pros,
                   count(*) FILTER (WHERE role = 'job_seeker') AS seekers,
                   count(*) FILTER (WHERE role = 'recruiter') AS recs
              FROM real_users WHERE created_at >= now() - interval '12 weeks' GROUP BY 1) x), '[]'::jsonb),
    'professionals', (SELECT jsonb_build_object(
        'registered', count(*),
        'has_job', count(*) FILTER (WHERE has_job),
        'has_skills', count(*) FILTER (WHERE has_skills),
        'open', count(*) FILTER (WHERE open),
        'verified', count(*) FILTER (WHERE professional_verified),
        'complete', count(*) FILTER (WHERE filled >= 9),
        'empty', count(*) FILTER (WHERE filled <= 1),
        'asked', count(*) FILTER (WHERE asked),
        'returned', count(*) FILTER (WHERE last_login_at::date > created_at::date)) FROM pro),
    'job_seekers', (SELECT jsonb_build_object(
        'registered', count(*),
        'has_resume', count(*) FILTER (WHERE has_resume),
        'has_skills', count(*) FILTER (WHERE has_skills),
        'complete', count(*) FILTER (WHERE filled >= 7),
        'empty', count(*) FILTER (WHERE filled <= 1),
        'asked', count(*) FILTER (WHERE asked)) FROM seeker),
    'smart_fill', COALESCE((SELECT jsonb_agg(jsonb_build_object('role', role, 'kind', kind, 'times', n)) FROM sf), '[]'::jsonb)
  ) INTO v_out;

  RETURN v_out;
END;
$$;

DROP VIEW public.professional_directory;
CREATE VIEW public.professional_directory
WITH (security_invoker = false, security_barrier = true) AS
 SELECT p.user_id,
        CASE
            WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true) THEN NULL::text
            ELSE p.company_name
        END AS company_name,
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
        CASE
            WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true) THEN NULL::jsonb
            ELSE p.experience
        END AS experience
   FROM public.profiles_professional p
  WHERE p.user_id IS NOT NULL AND auth.uid() IS NOT NULL AND (p.show_on_find IS NOT FALSE OR public.app_pro_link(p.user_id, false));
REVOKE ALL ON public.professional_directory FROM PUBLIC, anon;
GRANT SELECT ON public.professional_directory TO authenticated;
GRANT ALL ON public.professional_directory TO service_role;

DELETE FROM public.platform_settings WHERE key = 'pro_welcome_email_enabled';

COMMIT;
