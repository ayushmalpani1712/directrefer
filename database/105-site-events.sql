BEGIN;

CREATE TABLE public.site_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  visit_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('view', 'leave', 'rage_click', 'error', 'not_found')),
  path text NOT NULL,
  signed_in boolean NOT NULL DEFAULT false,
  role text,
  device text CHECK (device IN ('phone', 'tablet', 'desktop')),
  source text,
  seconds integer CHECK (seconds BETWEEN 0 AND 3600),
  detail text
);

CREATE INDEX site_events_created_at_idx ON public.site_events (created_at);
CREATE INDEX site_events_visit_idx ON public.site_events (visit_id, created_at);

ALTER TABLE public.site_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.site_events FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.track_site_event(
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
     OR p_kind NOT IN ('view', 'leave', 'rage_click', 'error', 'not_found') THEN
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

REVOKE ALL ON FUNCTION public.track_site_event(uuid, text, text, text, text, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_site_event(uuid, text, text, text, text, integer, text) TO anon, authenticated;

CREATE FUNCTION public.admin_site_stats(p_days integer DEFAULT 7) RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_from timestamptz := now() - make_interval(days => LEAST(GREATEST(COALESCE(p_days, 7), 1), 90));
  v_out jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only' USING ERRCODE = '42501';
  END IF;
  WITH ev AS (
    SELECT * FROM public.site_events WHERE created_at >= v_from
  ), visits AS (
    SELECT
      visit_id,
      min(created_at) AS started,
      bool_or(signed_in) AS signed_in,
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
        'median_seconds', COALESCE(round((percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds) FILTER (WHERE seconds > 0))::numeric), 0)
      ) FROM visits),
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

REVOKE ALL ON FUNCTION public.admin_site_stats(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_site_stats(integer) TO authenticated;

SELECT cron.schedule('directrefer-daily-site-events', '50 3 * * *',
  $cron$DELETE FROM public.site_events WHERE created_at < now() - interval '90 days'$cron$);

COMMIT;
