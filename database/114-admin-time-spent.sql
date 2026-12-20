BEGIN;

CREATE OR REPLACE FUNCTION public.admin_time_spent(p_days integer DEFAULT 7) RETURNS jsonb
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

REVOKE ALL ON FUNCTION public.admin_time_spent(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_time_spent(integer) TO authenticated;

COMMIT;
