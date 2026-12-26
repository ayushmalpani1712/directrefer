DO $t$
DECLARE
  v_out text := '';
  v_seeker uuid; v_seeker2 uuid; v_rec uuid; v_admin uuid; v_ok boolean; v_r text; v_n bigint; v_users integer; v_refs integer;
BEGIN
  SELECT count(*) INTO v_users FROM public.users;
  SELECT count(*) INTO v_refs FROM public.referrals;
  
  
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
  AS $h$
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
  $h$;
  
  CREATE FUNCTION public.admin_company_demand()
  RETURNS TABLE (company_name text, people bigint, first_asked timestamptz, last_asked timestamptz)
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = ''
  AS $h$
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
  $h$;
  
  REVOKE ALL ON FUNCTION public.request_company_referrer(text) FROM PUBLIC, anon;
  REVOKE ALL ON FUNCTION public.admin_company_demand() FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.request_company_referrer(text) TO authenticated;
  GRANT EXECUTE ON FUNCTION public.admin_company_demand() TO authenticated;
  
  
  SELECT id INTO v_seeker FROM public.users WHERE role = 'job_seeker' AND deleted_at IS NULL AND NOT is_demo AND email !~* '(e2e|@example\.|mailinator)' ORDER BY created_at LIMIT 1;
  SELECT id INTO v_seeker2 FROM public.users WHERE role = 'job_seeker' AND deleted_at IS NULL AND NOT is_demo AND email !~* '(e2e|@example\.|mailinator)' AND id <> v_seeker ORDER BY created_at LIMIT 1;
  SELECT id INTO v_rec FROM public.users WHERE role = 'recruiter' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT id INTO v_admin FROM public.users WHERE role = 'admin' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  v_out := v_out || CASE WHEN v_seeker IS NOT NULL AND v_seeker2 IS NOT NULL AND v_rec IS NOT NULL AND v_admin IS NOT NULL THEN 'ok   ' ELSE 'FAIL ' END || 'test people found; ';
  v_out := v_out || CASE WHEN NOT has_table_privilege('anon', 'public.company_demand', 'SELECT') AND NOT has_table_privilege('anon', 'public.company_demand', 'INSERT') THEN 'ok   ' ELSE 'FAIL ' END || 'signed-out visitors cannot read or write the table; ';
  v_out := v_out || CASE WHEN NOT has_table_privilege('authenticated', 'public.company_demand', 'SELECT') AND NOT has_table_privilege('authenticated', 'public.company_demand', 'INSERT') AND NOT has_table_privilege('authenticated', 'public.company_demand', 'UPDATE') AND NOT has_table_privilege('authenticated', 'public.company_demand', 'DELETE') THEN 'ok   ' ELSE 'FAIL ' END || 'signed-in users cannot touch the table directly; ';
  v_out := v_out || CASE WHEN NOT has_function_privilege('anon', 'public.request_company_referrer(text)', 'EXECUTE') AND NOT has_function_privilege('anon', 'public.admin_company_demand()', 'EXECUTE') THEN 'ok   ' ELSE 'FAIL ' END || 'signed-out visitors cannot call either function; ';
  v_out := v_out || CASE WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.company_demand'::regclass) THEN 'ok   ' ELSE 'FAIL ' END || 'row security is on; ';
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  v_ok := false;
  BEGIN PERFORM public.request_company_referrer('Acme Corp'); EXCEPTION WHEN OTHERS THEN v_ok := (SQLSTATE = '42501'); END;
  v_out := v_out || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'no sign-in is refused; ';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_rec, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_rec::text, true);
  v_ok := false;
  BEGIN PERFORM public.request_company_referrer('Acme Corp'); EXCEPTION WHEN OTHERS THEN v_ok := (SQLSTATE = '42501'); END;
  v_out := v_out || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'a recruiter account is refused; ';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_seeker::text, true);
  v_r := public.request_company_referrer('  Acme   Corp ');
  v_out := v_out || CASE WHEN v_r = 'saved' AND (SELECT company_name FROM public.company_demand WHERE user_id = v_seeker) = 'Acme Corp' THEN 'ok   ' ELSE 'FAIL ' END || 'a personal account saves a tidied company name; ';
  v_r := public.request_company_referrer('ACME corp');
  v_out := v_out || CASE WHEN v_r = 'already' AND (SELECT count(*) FROM public.company_demand WHERE user_id = v_seeker) = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'the same company in other letter case is not saved twice; ';
  v_ok := false;
  BEGIN PERFORM public.request_company_referrer('a'); EXCEPTION WHEN OTHERS THEN v_ok := (SQLSTATE = '22023'); END;
  v_out := v_out || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'a one-letter name is refused; ';
  v_ok := false;
  BEGIN PERFORM public.request_company_referrer('12345'); EXCEPTION WHEN OTHERS THEN v_ok := (SQLSTATE = '22023'); END;
  v_out := v_out || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'a name with no letters is refused; ';
  v_ok := false;
  BEGIN PERFORM public.request_company_referrer('https://acme.com/jobs'); EXCEPTION WHEN OTHERS THEN v_ok := (SQLSTATE = '22023'); END;
  v_out := v_out || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'a link is refused; ';
  v_ok := false;
  BEGIN PERFORM public.request_company_referrer('me@acme.com'); EXCEPTION WHEN OTHERS THEN v_ok := (SQLSTATE = '22023'); END;
  v_out := v_out || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'an email is refused; ';
  v_ok := false;
  BEGIN PERFORM public.request_company_referrer(repeat('x', 81)); EXCEPTION WHEN OTHERS THEN v_ok := (SQLSTATE = '22023'); END;
  v_out := v_out || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'a name over 80 letters is refused; ';
  v_ok := false;
  BEGIN PERFORM public.request_company_referrer(NULL); EXCEPTION WHEN OTHERS THEN v_ok := (SQLSTATE = '22023'); END;
  v_out := v_out || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'an empty name is refused; ';
  FOR i IN 1..9 LOOP PERFORM public.request_company_referrer('Company ' || chr(64 + i)); END LOOP;
  v_out := v_out || CASE WHEN (SELECT count(*) FROM public.company_demand WHERE user_id = v_seeker) = 10 THEN 'ok   ' ELSE 'FAIL ' END || 'ten companies in a day are saved; ';
  v_ok := false;
  BEGIN PERFORM public.request_company_referrer('One Too Many'); EXCEPTION WHEN OTHERS THEN v_ok := (SQLSTATE = 'P0001'); END;
  v_out := v_out || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'the eleventh in a day is refused; ';
  v_ok := false;
  BEGIN PERFORM public.admin_company_demand(); EXCEPTION WHEN OTHERS THEN v_ok := (SQLSTATE = '42501'); END;
  v_out := v_out || CASE WHEN v_ok THEN 'ok   ' ELSE 'FAIL ' END || 'a non-admin cannot read the list; ';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_seeker2, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_seeker2::text, true);
  v_r := public.request_company_referrer('acme corp');
  v_out := v_out || CASE WHEN v_r = 'saved' THEN 'ok   ' ELSE 'FAIL ' END || 'a second person can ask for the same company; ';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  SELECT people INTO v_n FROM public.admin_company_demand() WHERE company_name = 'Acme Corp';
  v_out := v_out || CASE WHEN v_n = 2 THEN 'ok   ' ELSE 'FAIL ' END || 'the admin list counts two people for that company under one name; ';
  v_out := v_out || CASE WHEN (SELECT count(*) FROM public.admin_company_demand()) = 10 AND (SELECT company_name FROM public.admin_company_demand() LIMIT 1) = 'Acme Corp' THEN 'ok   ' ELSE 'FAIL ' END || 'the admin list has ten companies, most wanted first; ';
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  DELETE FROM public.company_demand WHERE user_id = v_seeker2;
  v_out := v_out || CASE WHEN (SELECT count(*) FROM public.users) = v_users AND (SELECT count(*) FROM public.referrals) = v_refs THEN 'ok   ' ELSE 'FAIL ' END || 'users and referrals are untouched; ';

  RAISE EXCEPTION 'DRYRUN %', v_out;
END $t$;
