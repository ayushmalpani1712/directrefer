BEGIN;

CREATE TABLE public.company_demand (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  company_name text NOT NULL CHECK (char_length(company_name) BETWEEN 2 AND 80),
  company_key text NOT NULL CHECK (char_length(company_key) BETWEEN 2 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, company_key)
);

CREATE INDEX company_demand_key_idx ON public.company_demand (company_key);

ALTER TABLE public.company_demand ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.company_demand FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.request_company_referrer(p_company text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_name text := btrim(regexp_replace(COALESCE(p_company, ''), '\s+', ' ', 'g'));
  v_key text := lower(v_name);
  v_today integer;
BEGIN
  IF v_uid IS NULL OR NOT public.app_is_individual(v_uid) THEN
    RAISE EXCEPTION 'Sign in with a personal account first' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_name) < 2 OR char_length(v_name) > 80 OR v_name !~ '[[:alpha:]]' OR v_name ~* '(https?://|www\.|@)' THEN
    RAISE EXCEPTION 'Enter a company name' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.company_demand d WHERE d.user_id = v_uid AND d.company_key = v_key) THEN
    RETURN 'already';
  END IF;
  SELECT count(*) INTO v_today FROM public.company_demand d
   WHERE d.user_id = v_uid AND d.created_at > now() - interval '1 day';
  IF v_today >= 10 THEN
    RAISE EXCEPTION 'You have asked for many companies today. Try again tomorrow.' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.company_demand (user_id, company_name, company_key)
  VALUES (v_uid, v_name, v_key)
  ON CONFLICT (user_id, company_key) DO NOTHING;
  RETURN 'saved';
END;
$$;

CREATE FUNCTION public.admin_company_demand()
RETURNS TABLE (company_name text, people bigint, first_asked timestamptz, last_asked timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admins only' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT (array_agg(d.company_name ORDER BY d.created_at))[1], count(*), min(d.created_at), max(d.created_at)
    FROM public.company_demand d
    JOIN public.users u ON u.id = d.user_id
   WHERE NOT u.is_demo AND u.deleted_at IS NULL AND u.email !~* '(e2e|@example\.|mailinator)'
   GROUP BY d.company_key
   ORDER BY count(*) DESC, max(d.created_at) DESC
   LIMIT 200;
END;
$$;

REVOKE ALL ON FUNCTION public.request_company_referrer(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_company_demand() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_company_referrer(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_company_demand() TO authenticated;

COMMIT;
