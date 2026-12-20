BEGIN;

CREATE TABLE public.share_links (
  code text PRIMARY KEY CHECK (code ~ '^[0-9a-f]{10}$'),
  owner_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('job', 'profile')),
  path text NOT NULL CHECK (path ~ '^/[A-Za-z0-9/_.-]{1,150}$'),
  label text,
  clicks integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_click_at timestamptz,
  UNIQUE (owner_id, path)
);

ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.share_links FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.create_share_link(p_kind text, p_path text, p_label text DEFAULT NULL) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in first' USING ERRCODE = '42501';
  END IF;
  IF p_kind IS NULL OR p_kind NOT IN ('job', 'profile') OR p_path IS NULL OR p_path !~ '^/[A-Za-z0-9/_.-]{1,150}$' THEN
    RAISE EXCEPTION 'Invalid link' USING ERRCODE = '22023';
  END IF;
  SELECT s.code INTO v_code FROM public.share_links s WHERE s.owner_id = v_uid AND s.path = p_path;
  IF v_code IS NOT NULL THEN
    RETURN v_code;
  END IF;
  IF (SELECT count(*) FROM public.share_links s WHERE s.owner_id = v_uid) >= 200 THEN
    RAISE EXCEPTION 'Too many share links' USING ERRCODE = '54000';
  END IF;
  v_code := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  INSERT INTO public.share_links (code, owner_id, kind, path, label)
  VALUES (v_code, v_uid, p_kind, p_path, left(p_label, 120))
  ON CONFLICT (owner_id, path) DO NOTHING;
  SELECT s.code INTO v_code FROM public.share_links s WHERE s.owner_id = v_uid AND s.path = p_path;
  RETURN v_code;
END;
$$;

CREATE FUNCTION public.record_share_click(p_code text) RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.share_links
     SET clicks = clicks + 1, last_click_at = now()
   WHERE code = p_code
     AND owner_id IS DISTINCT FROM auth.uid()
     AND clicks < 1000000;
$$;

CREATE FUNCTION public.my_share_links() RETURNS TABLE (
  code text, kind text, path text, label text, clicks integer, created_at timestamptz, last_click_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT s.code, s.kind, s.path, s.label, s.clicks, s.created_at, s.last_click_at
    FROM public.share_links s
   WHERE s.owner_id = auth.uid()
   ORDER BY s.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.create_share_link(text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.my_share_links() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_share_click(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_share_link(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_share_links() TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_share_click(text) TO anon, authenticated;

COMMIT;
