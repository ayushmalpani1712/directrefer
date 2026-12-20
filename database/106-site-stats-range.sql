BEGIN;

CREATE OR REPLACE FUNCTION public.admin_site_stats(p_days integer DEFAULT 7) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_from timestamptz := now() - make_interval(days => LEAST(GREATEST(COALESCE(p_days, 7), 1), 90));
  v_days integer := LEAST(GREATEST(COALESCE(p_days, 7), 1), 90);
  v_first timestamptz;
  v_last timestamptz;
  v_prev jsonb;
  v_out jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only' USING ERRCODE = '42501';
  END IF;
  SELECT min(created_at), max(created_at) INTO v_first, v_last FROM public.site_events;
  IF v_first IS NOT NULL AND v_first <= v_from - make_interval(days => v_days) THEN
    SELECT jsonb_build_object('visits', count(*), 'signed_in', count(*) FILTER (WHERE s))
      INTO v_prev
      FROM (SELECT visit_id, bool_or(signed_in) AS s FROM public.site_events
        WHERE created_at >= v_from - make_interval(days => v_days) AND created_at < v_from GROUP BY visit_id) p;
  END IF;
  WITH ev AS (
    SELECT * FROM public.site_events WHERE created_at >= v_from
  ), visits AS (
    SELECT
      visit_id,
      min(created_at) AS started,
      bool_or(signed_in) AS signed_in,
      (array_agg(role ORDER BY created_at) FILTER (WHERE role IS NOT NULL))[1] AS role,
      count(*) FILTER (WHERE kind = 'view') AS views,
      COALESCE(sum(seconds) FILTER (WHERE kind = 'leave'), 0) AS seconds,
      bool_or(kind = 'view' AND path = '/login') AS saw_login,
      (array_agg(path ORDER BY created_at DESC) FILTER (WHERE kind = 'view'))[1] AS last_path,
      (array_agg(source ORDER BY created_at) FILTER (WHERE source IS NOT NULL))[1] AS source,
      (array_agg(device ORDER BY created_at) FILTER (WHERE device IS NOT NULL))[1] AS device
    FROM ev GROUP BY visit_id
  )
  SELECT jsonb_build_object(
    'totals', (SELECT jsonb_build_object(
        'visits', count(*),
        'signed_in', count(*) FILTER (WHERE signed_in),
        'saw_login', count(*) FILTER (WHERE saw_login),
        'page_views', COALESCE(sum(views), 0),
        'one_page', count(*) FILTER (WHERE views <= 1),
        'timed_visits', count(*) FILTER (WHERE seconds > 0),
        'median_seconds', COALESCE(round((percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds) FILTER (WHERE seconds > 0))::numeric), 0)
      ) FROM visits),
    'range', jsonb_build_object('first_event', v_first, 'last_event', v_last, 'from', v_from),
    'previous', v_prev,
    'roles', (SELECT COALESCE(jsonb_agg(jsonb_build_object('role', role, 'visits', n) ORDER BY n DESC), '[]'::jsonb)
      FROM (SELECT role, count(*) AS n FROM visits WHERE role IS NOT NULL GROUP BY 1) x),
    'days', (SELECT COALESCE(jsonb_agg(jsonb_build_object('day', d, 'visits', v, 'signed_in', s) ORDER BY d), '[]'::jsonb)
      FROM (SELECT (started AT TIME ZONE 'Asia/Kolkata')::date AS d, count(*) AS v, count(*) FILTER (WHERE signed_in) AS s FROM visits GROUP BY 1) x),
    'pages', (SELECT COALESCE(jsonb_agg(jsonb_build_object('path', path, 'views', views, 'visits', visits, 'avg_seconds', avg_seconds) ORDER BY views DESC), '[]'::jsonb)
      FROM (SELECT path,
          count(*) FILTER (WHERE kind = 'view') AS views,
          count(DISTINCT visit_id) FILTER (WHERE kind = 'view') AS visits,
          COALESCE(round(avg(seconds) FILTER (WHERE kind = 'leave')), 0) AS avg_seconds
        FROM ev WHERE kind IN ('view', 'leave') GROUP BY path
        HAVING count(*) FILTER (WHERE kind = 'view') > 0
        ORDER BY 2 DESC LIMIT 20) x),
    'exits', (SELECT COALESCE(jsonb_agg(jsonb_build_object('path', last_path, 'visits', n) ORDER BY n DESC), '[]'::jsonb)
      FROM (SELECT last_path, count(*) AS n FROM visits WHERE last_path IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 10) x),
    'sources', (SELECT COALESCE(jsonb_agg(jsonb_build_object('source', source, 'visits', n) ORDER BY n DESC), '[]'::jsonb)
      FROM (SELECT COALESCE(source, 'unknown') AS source, count(*) AS n FROM visits GROUP BY 1 ORDER BY 2 DESC LIMIT 10) x),
    'devices', (SELECT COALESCE(jsonb_agg(jsonb_build_object('device', device, 'visits', n) ORDER BY n DESC), '[]'::jsonb)
      FROM (SELECT COALESCE(device, 'unknown') AS device, count(*) AS n FROM visits GROUP BY 1) x),
    'trouble', (SELECT COALESCE(jsonb_agg(jsonb_build_object('kind', kind, 'path', path, 'detail', detail, 'times', n, 'visits', v) ORDER BY v DESC, n DESC), '[]'::jsonb)
      FROM (SELECT kind, path, COALESCE(detail, '') AS detail, count(*) AS n, count(DISTINCT visit_id) AS v
        FROM ev WHERE kind IN ('rage_click', 'error', 'not_found') GROUP BY 1, 2, 3 ORDER BY 5 DESC, 4 DESC LIMIT 40) x)
  ) INTO v_out;
  RETURN v_out;
END;
$$;

COMMIT;
