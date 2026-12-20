DO $t$ DECLARE v_admin uuid; v_user uuid; v_j jsonb; v_out text := ''; BEGIN
EXECUTE $ddl$CREATE OR REPLACE FUNCTION public.admin_time_spent(p_days integer DEFAULT 7) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_from timestamptz := now() - make_interval(days => LEAST(GREATEST(COALESCE(p_days, 7), 1), 90));
  v_first timestamptz;
  v_out jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only' USING ERRCODE = '42501';
  END IF;

  SELECT min(created_at) INTO v_first FROM public.site_events;

  WITH ev AS (
    SELECT * FROM public.site_events WHERE created_at >= v_from
  ), visits AS (
    SELECT
      visit_id,
      min(created_at) AS started,
      bool_or(signed_in) AS signed_in,
      (array_agg(role ORDER BY created_at) FILTER (WHERE role IS NOT NULL))[1] AS role,
      (array_agg(device ORDER BY created_at) FILTER (WHERE device IS NOT NULL))[1] AS device,
      COALESCE(sum(seconds) FILTER (WHERE kind = 'leave'), 0)::integer AS seconds
    FROM ev GROUP BY visit_id
  ), timed AS (
    SELECT * FROM visits WHERE seconds > 0
  )
  SELECT jsonb_build_object(
    'from', v_from,
    'first_event', v_first,
    'totals', (SELECT jsonb_build_object(
        'visits', (SELECT count(*) FROM visits),
        'timed_visits', count(*),
        'total_seconds', COALESCE(sum(seconds), 0),
        'median_seconds', COALESCE(round((percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds))::numeric), 0),
        'average_seconds', COALESCE(round(avg(seconds)), 0),
        'longest_seconds', COALESCE(max(seconds), 0)
      ) FROM timed),
    'sign_in', (SELECT COALESCE(jsonb_agg(jsonb_build_object('signed_in', signed_in, 'visits', n, 'total_seconds', total, 'median_seconds', med) ORDER BY signed_in DESC), '[]'::jsonb)
      FROM (SELECT signed_in, count(*) AS n, sum(seconds) AS total,
                   round((percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds))::numeric) AS med
              FROM timed GROUP BY 1) x),
    'roles', (SELECT COALESCE(jsonb_agg(jsonb_build_object('role', role, 'visits', n, 'total_seconds', total, 'median_seconds', med) ORDER BY total DESC), '[]'::jsonb)
      FROM (SELECT role, count(*) AS n, sum(seconds) AS total,
                   round((percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds))::numeric) AS med
              FROM timed WHERE role IS NOT NULL GROUP BY 1) x),
    'devices', (SELECT COALESCE(jsonb_agg(jsonb_build_object('device', device, 'visits', n, 'total_seconds', total, 'median_seconds', med) ORDER BY total DESC), '[]'::jsonb)
      FROM (SELECT COALESCE(device, 'unknown') AS device, count(*) AS n, sum(seconds) AS total,
                   round((percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds))::numeric) AS med
              FROM timed GROUP BY 1) x),
    'lengths', (SELECT jsonb_build_object(
        'under_30s', count(*) FILTER (WHERE seconds < 30),
        'under_2m', count(*) FILTER (WHERE seconds >= 30 AND seconds < 120),
        'under_10m', count(*) FILTER (WHERE seconds >= 120 AND seconds < 600),
        'over_10m', count(*) FILTER (WHERE seconds >= 600)
      ) FROM timed),
    'days', (SELECT COALESCE(jsonb_agg(jsonb_build_object('day', d, 'visits', n, 'total_seconds', total, 'median_seconds', med) ORDER BY d), '[]'::jsonb)
      FROM (SELECT to_char(started AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS d, count(*) AS n, sum(seconds) AS total,
                   round((percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds))::numeric) AS med
              FROM timed GROUP BY 1) x),
    'pages', (SELECT COALESCE(jsonb_agg(jsonb_build_object('path', path, 'visits', v, 'total_seconds', total, 'average_seconds', average) ORDER BY total DESC), '[]'::jsonb)
      FROM (SELECT path, count(DISTINCT visit_id) AS v, sum(seconds) AS total, round(avg(seconds)) AS average
              FROM ev WHERE kind = 'leave' AND seconds > 0 GROUP BY path ORDER BY 3 DESC LIMIT 15) x)
  ) INTO v_out;

  RETURN v_out;
END;
$$;

$ddl$;
SELECT id INTO v_admin FROM public.users WHERE role::text='admin' LIMIT 1; SELECT id INTO v_user FROM public.users WHERE role::text='job_seeker' LIMIT 1;
PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true); PERFORM set_config('request.jwt.claim.sub', v_user::text, true);
BEGIN v_j := public.admin_time_spent(7); v_out := v_out || 'FAIL non-admin got data; '; EXCEPTION WHEN OTHERS THEN v_out := v_out || 'ok non-admin refused (' || SQLSTATE || '); '; END;
PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true); PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
v_j := public.admin_time_spent(30);
v_out := v_out || CASE WHEN (v_j->'totals'->>'median_seconds')::numeric = (public.admin_site_stats(30)->'totals'->>'median_seconds')::numeric THEN 'ok typical visit matches the Visitors page; ' ELSE 'FAIL typical visit differs from the Visitors page; ' END;
v_out := v_out || CASE WHEN (v_j->'totals'->>'timed_visits')::int = (SELECT COALESCE(sum((x->>'visits')::int),0) FROM jsonb_array_elements(v_j->'days') x) THEN 'ok days add up to the total; ' ELSE 'FAIL days do not add up; ' END;
v_out := v_out || CASE WHEN (v_j->'totals'->>'timed_visits')::int = (v_j->'lengths'->>'under_30s')::int + (v_j->'lengths'->>'under_2m')::int + (v_j->'lengths'->>'under_10m')::int + (v_j->'lengths'->>'over_10m')::int THEN 'ok lengths add up to the total; ' ELSE 'FAIL lengths do not add up; ' END;
RAISE EXCEPTION 'DRYRUN % DATA %', v_out, v_j::text; END $t$;
