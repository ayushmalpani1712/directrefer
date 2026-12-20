BEGIN;

ALTER TABLE public.site_events DROP CONSTRAINT site_events_kind_check;
ALTER TABLE public.site_events ADD CONSTRAINT site_events_kind_check
  CHECK (kind IN ('view', 'leave', 'rage_click', 'error', 'not_found', 'smartfill_open', 'smartfill_read', 'smartfill_saved', 'smartfill_failed'));

CREATE OR REPLACE FUNCTION public.track_site_event(
  p_visit uuid,
  p_kind text,
  p_path text,
  p_device text DEFAULT NULL,
  p_source text DEFAULT NULL,
  p_seconds integer DEFAULT NULL,
  p_detail text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text;
BEGIN
  IF p_visit IS NULL OR p_path IS NULL OR p_kind IS NULL
     OR p_kind NOT IN ('view', 'leave', 'rage_click', 'error', 'not_found', 'smartfill_open', 'smartfill_read', 'smartfill_saved', 'smartfill_failed') THEN
    RETURN;
  END IF;
  IF v_uid IS NOT NULL THEN
    SELECT u.role::text INTO v_role FROM public.users u WHERE u.id = v_uid;
    IF v_role = 'admin' THEN
      RETURN;
    END IF;
  END IF;
  IF (SELECT count(*) FROM public.site_events e WHERE e.visit_id = p_visit AND e.created_at > now() - interval '1 hour') >= 400 THEN
    RETURN;
  END IF;
  IF (SELECT count(*) FROM public.site_events e WHERE e.created_at > now() - interval '1 hour') >= 20000 THEN
    RETURN;
  END IF;
  INSERT INTO public.site_events (visit_id, kind, path, signed_in, role, device, source, seconds, detail)
  VALUES (
    p_visit,
    p_kind,
    left(regexp_replace(split_part(split_part(p_path, '?', 1), '#', 1),
      '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', ':id', 'gi'), 120),
    v_uid IS NOT NULL,
    v_role,
    CASE WHEN p_device IN ('phone', 'tablet', 'desktop') THEN p_device END,
    left(p_source, 60),
    CASE WHEN p_seconds IS NULL THEN NULL ELSE LEAST(GREATEST(p_seconds, 0), 3600) END,
    left(regexp_replace(p_detail, '\S+@\S+', '[email]', 'g'), 120)
  );
END;
$$;

CREATE FUNCTION public.admin_growth_stats() RETURNS jsonb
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

REVOKE ALL ON FUNCTION public.admin_growth_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_growth_stats() TO authenticated;

COMMIT;
