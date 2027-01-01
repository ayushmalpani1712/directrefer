BEGIN;

CREATE OR REPLACE FUNCTION public.admin_insights(p_days integer DEFAULT 7) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_days integer := LEAST(GREATEST(COALESCE(p_days, 7), 1), 365);
  v_from timestamptz := now() - make_interval(days => LEAST(GREATEST(COALESCE(p_days, 7), 1), 365));
  v_prev timestamptz := now() - make_interval(days => 2 * LEAST(GREATEST(COALESCE(p_days, 7), 1), 365));
  v_out jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only' USING ERRCODE = '42501';
  END IF;

  WITH real_users AS (
    SELECT u.id, u.role::text AS role, u.created_at, u.last_login_at, u.full_name, u.city, u.linkedin, u.professional_verified
      FROM public.users u
     WHERE NOT u.is_demo AND u.deleted_at IS NULL AND u.email !~* '(e2e|@example\.|mailinator|\.test$)' AND u.role::text <> 'admin'
  ),
  refs AS (
    SELECT f.id, f.requester_id, f.professional_id, f.created_at, f.responded_at,
           CASE WHEN f.status::text = 'expired' AND f.pipeline_stage::text IS DISTINCT FROM 'expired' THEN 'withdrawn' ELSE f.status::text END AS status,
           f.status::text IN ('accepted', 'referral_submitted', 'application_submitted') AS accepted,
           f.status::text IN ('referral_submitted', 'application_submitted') AS referred
      FROM public.referrals f
      JOIN real_users a ON a.id = f.requester_id
      JOIN real_users b ON b.id = f.professional_id
     WHERE f.deleted_at IS NULL
  ),
  pro AS (
    SELECT r.id, r.professional_verified,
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
           COALESCE(p.open_for_referrals, false) AS open,
           EXISTS (SELECT 1 FROM refs f WHERE f.professional_id = r.id) AS asked,
           EXISTS (SELECT 1 FROM refs f WHERE f.professional_id = r.id AND (f.responded_at IS NOT NULL OR f.status IN ('accepted', 'rejected', 'referral_submitted', 'application_submitted'))) AS answered,
           EXISTS (SELECT 1 FROM refs f WHERE f.professional_id = r.id AND f.accepted) AS accepted,
           EXISTS (SELECT 1 FROM refs f WHERE f.professional_id = r.id AND f.referred) AS referred
      FROM real_users r LEFT JOIN public.profiles_professional p ON p.user_id = r.id AND p.deleted_at IS NULL
     WHERE r.role = 'professional'
        OR (r.role = 'job_seeker' AND p.user_id IS NOT NULL
            AND (btrim(COALESCE(p.company_name, '')) <> '' OR btrim(COALESCE(p.job_title, '')) <> '' OR p.open_for_referrals IS TRUE))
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
           EXISTS (SELECT 1 FROM refs f WHERE f.requester_id = r.id) AS asked,
           EXISTS (SELECT 1 FROM refs f WHERE f.requester_id = r.id AND f.accepted) AS accepted,
           EXISTS (SELECT 1 FROM refs f WHERE f.requester_id = r.id AND f.referred) AS referred
      FROM real_users r LEFT JOIN public.profiles_job_seeker s ON s.user_id = r.id
     WHERE r.role = 'job_seeker'
  )
  SELECT jsonb_build_object(
    'generated_at', now(),
    'days', v_days,
    'from', v_from,
    'summary', jsonb_build_object(
      'now', jsonb_build_object(
        'signups', (SELECT count(*) FROM real_users WHERE created_at >= v_from),
        'requests', (SELECT count(*) FROM refs WHERE created_at >= v_from),
        'answered', (SELECT count(*) FROM refs WHERE responded_at >= v_from),
        'accepted', (SELECT count(*) FROM refs WHERE responded_at >= v_from AND accepted)),
      'before', jsonb_build_object(
        'signups', (SELECT count(*) FROM real_users WHERE created_at >= v_prev AND created_at < v_from),
        'requests', (SELECT count(*) FROM refs WHERE created_at >= v_prev AND created_at < v_from),
        'answered', (SELECT count(*) FROM refs WHERE responded_at >= v_prev AND responded_at < v_from),
        'accepted', (SELECT count(*) FROM refs WHERE responded_at >= v_prev AND responded_at < v_from AND accepted))),
    'signup_days', COALESCE((SELECT jsonb_agg(jsonb_build_object('day', d, 'professionals', pros, 'job_seekers', seekers, 'recruiters', recs) ORDER BY d)
      FROM (SELECT to_char(created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS d,
                   count(*) FILTER (WHERE role = 'professional') AS pros,
                   count(*) FILTER (WHERE role = 'job_seeker') AS seekers,
                   count(*) FILTER (WHERE role = 'recruiter') AS recs
              FROM real_users WHERE created_at >= v_from GROUP BY 1) x), '[]'::jsonb),
    'people', jsonb_build_object(
      'total', (SELECT count(*) FROM real_users),
      'active_7', (SELECT count(*) FROM real_users WHERE last_login_at >= now() - interval '7 days'),
      'active_30', (SELECT count(*) FROM real_users WHERE last_login_at >= now() - interval '30 days'),
      'came_back', (SELECT count(*) FROM real_users WHERE last_login_at::date > created_at::date),
      'quiet_30', (SELECT count(*) FROM real_users WHERE created_at < now() - interval '30 days' AND (last_login_at IS NULL OR last_login_at < now() - interval '30 days')),
      'roles', COALESCE((SELECT jsonb_agg(jsonb_build_object('role', role, 'total', n, 'active_7', a7, 'active_30', a30, 'came_back', back) ORDER BY n DESC)
        FROM (SELECT role, count(*) AS n,
                     count(*) FILTER (WHERE last_login_at >= now() - interval '7 days') AS a7,
                     count(*) FILTER (WHERE last_login_at >= now() - interval '30 days') AS a30,
                     count(*) FILTER (WHERE last_login_at::date > created_at::date) AS back
                FROM real_users GROUP BY 1) x), '[]'::jsonb)),
    'job_seekers', (SELECT jsonb_build_object(
        'registered', count(*),
        'started', count(*) FILTER (WHERE filled >= 2),
        'has_resume', count(*) FILTER (WHERE has_resume),
        'complete', count(*) FILTER (WHERE filled >= 7),
        'asked', count(*) FILTER (WHERE asked),
        'accepted', count(*) FILTER (WHERE accepted),
        'referred', count(*) FILTER (WHERE referred)) FROM seeker),
    'professionals', (SELECT jsonb_build_object(
        'registered', count(*),
        'has_job', count(*) FILTER (WHERE has_job),
        'complete', count(*) FILTER (WHERE filled >= 9),
        'open', count(*) FILTER (WHERE open),
        'verified', count(*) FILTER (WHERE professional_verified),
        'asked', count(*) FILTER (WHERE asked),
        'answered', count(*) FILTER (WHERE answered),
        'accepted', count(*) FILTER (WHERE accepted),
        'referred', count(*) FILTER (WHERE referred)) FROM pro),
    'referrals', (SELECT jsonb_build_object(
        'total', count(*),
        'waiting', count(*) FILTER (WHERE status = 'pending'),
        'accepted', count(*) FILTER (WHERE accepted),
        'declined', count(*) FILTER (WHERE status = 'rejected'),
        'expired', count(*) FILTER (WHERE status = 'expired'),
        'withdrawn', count(*) FILTER (WHERE status = 'withdrawn'),
        'referred', count(*) FILTER (WHERE referred),
        'replied', count(*) FILTER (WHERE responded_at IS NOT NULL),
        'reply_hours', round((percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (responded_at - created_at)) / 3600.0) FILTER (WHERE responded_at IS NOT NULL))::numeric, 1)) FROM refs),
    'referral_weeks', COALESCE((SELECT jsonb_agg(jsonb_build_object('week', wk, 'sent', sent, 'accepted', acc, 'declined', dec, 'expired', ex, 'waiting', wait) ORDER BY wk)
      FROM (SELECT to_char(date_trunc('week', created_at AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD') AS wk,
                   count(*) AS sent,
                   count(*) FILTER (WHERE accepted) AS acc,
                   count(*) FILTER (WHERE status = 'rejected') AS dec,
                   count(*) FILTER (WHERE status = 'expired') AS ex,
                   count(*) FILTER (WHERE status = 'pending') AS wait
              FROM refs WHERE created_at >= now() - interval '12 weeks' GROUP BY 1) x), '[]'::jsonb),
    'shares', COALESCE((SELECT jsonb_agg(jsonb_build_object('kind', kind, 'links', links, 'opens', opens, 'new_links', fresh) ORDER BY kind)
      FROM (SELECT l.kind, count(*) AS links, COALESCE(sum(l.clicks), 0) AS opens,
                   count(*) FILTER (WHERE l.created_at >= v_from) AS fresh
              FROM public.share_links l JOIN real_users o ON o.id = l.owner_id GROUP BY 1) x), '[]'::jsonb)
  ) INTO v_out;

  RETURN v_out;
END;
$$;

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
     WHERE NOT u.is_demo AND u.deleted_at IS NULL AND u.email !~* '(e2e|@example\.|mailinator|\.test$)' AND u.role::text <> 'admin'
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
      FROM real_users r LEFT JOIN public.profiles_professional p ON p.user_id = r.id AND p.deleted_at IS NULL
     WHERE r.role = 'professional'
        OR (r.role = 'job_seeker' AND p.user_id IS NOT NULL
            AND (btrim(COALESCE(p.company_name, '')) <> '' OR btrim(COALESCE(p.job_title, '')) <> '' OR p.open_for_referrals IS TRUE))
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
  ),
  camp AS (
    SELECT v.source, count(*) AS visits,
           count(*) FILTER (WHERE v.signed) AS signed_in,
           count(*) FILTER (WHERE v.pro) AS professionals
      FROM (SELECT visit_id,
                   max(source) FILTER (WHERE source IS NOT NULL) AS source,
                   bool_or(signed_in) AS signed,
                   bool_or(role = 'professional') AS pro
              FROM public.site_events
             WHERE created_at >= now() - interval '30 days'
             GROUP BY 1) v
     WHERE v.source IS NOT NULL
     GROUP BY 1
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
    'smart_fill', COALESCE((SELECT jsonb_agg(jsonb_build_object('role', role, 'kind', kind, 'times', n)) FROM sf), '[]'::jsonb),
    'campaigns', COALESCE((SELECT jsonb_agg(jsonb_build_object('source', source, 'visits', visits, 'signed_in', signed_in, 'professionals', professionals) ORDER BY visits DESC) FROM camp), '[]'::jsonb),
    'emails', (SELECT jsonb_build_object(
        'welcome_sent', count(*) FILTER (WHERE template = 'professional_welcome' AND status = 'sent'),
        'winback_sent', count(*) FILTER (WHERE template = 'professional_winback' AND status = 'sent')) FROM public.email_log)
  ) INTO v_out;

  RETURN v_out;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_insights(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_insights(integer) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_growth_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_growth_stats() TO authenticated;

COMMIT;
