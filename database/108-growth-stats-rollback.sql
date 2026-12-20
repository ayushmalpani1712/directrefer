BEGIN;

DROP FUNCTION IF EXISTS public.admin_growth_stats();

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

DELETE FROM public.site_events WHERE kind LIKE 'smartfill_%';
ALTER TABLE public.site_events DROP CONSTRAINT site_events_kind_check;
ALTER TABLE public.site_events ADD CONSTRAINT site_events_kind_check
  CHECK (kind IN ('view', 'leave', 'rage_click', 'error', 'not_found'));

COMMIT;
