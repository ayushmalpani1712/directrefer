-- Dry-run for migration 100. Creates the function, checks it, removes it, then
-- raises so the whole transaction is undone. Nothing is kept.
DO $test$
DECLARE
  v_out text := '';
  v_new uuid;
  v_old uuid;
  v_old_at timestamptz;
  v_at timestamptz;
  v_at2 timestamptz;
  v_n int;
  v_before int;
  v_err text;
BEGIN
  SELECT id INTO v_new FROM public.users WHERE terms_accepted_at IS NULL AND role <> 'admin' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT id, terms_accepted_at INTO v_old, v_old_at FROM public.users WHERE terms_accepted_at IS NOT NULL AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT count(*) INTO v_before FROM public.users WHERE terms_accepted_at IS NULL;

  EXECUTE $q$CREATE FUNCTION public.accept_terms()
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_at timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to continue' USING ERRCODE = '42501';
  END IF;
  UPDATE public.users
     SET terms_accepted_at = coalesce(terms_accepted_at, now()),
         privacy_accepted_at = coalesce(privacy_accepted_at, now())
   WHERE id = v_uid
  RETURNING terms_accepted_at INTO v_at;
  RETURN v_at;
END;
$function$$q$;
  EXECUTE $q$REVOKE ALL ON FUNCTION public.accept_terms() FROM PUBLIC, anon$q$;
  EXECUTE $q$GRANT EXECUTE ON FUNCTION public.accept_terms() TO authenticated, service_role$q$;

  v_out := v_out || E'\n' || CASE WHEN v_new IS NOT NULL AND v_old IS NOT NULL THEN 'ok   ' ELSE 'FAIL ' END || 'found one account with no record and one with a record to test with';
  v_out := v_out || E'\n' || CASE WHEN has_function_privilege('authenticated','public.accept_terms()','EXECUTE') THEN 'ok   ' ELSE 'FAIL ' END || 'signed-in users may call accept_terms';
  v_out := v_out || E'\n' || CASE WHEN NOT has_function_privilege('anon','public.accept_terms()','EXECUTE') THEN 'ok   ' ELSE 'FAIL ' END || 'signed-out visitors may not call accept_terms';
  v_out := v_out || E'\n' || CASE WHEN NOT (SELECT prosecdef FROM pg_proc WHERE oid='public.accept_terms()'::regprocedure) THEN 'ok   ' ELSE 'FAIL ' END || 'accept_terms runs with the caller''s own rights';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_new, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_new::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT public.accept_terms() INTO v_at;
  EXECUTE 'RESET ROLE';
  v_out := v_out || E'\n' || CASE WHEN v_at IS NOT NULL AND v_at > now() - interval '1 minute' THEN 'ok   ' ELSE 'FAIL ' END || 'an account with no record gets the server time';
  SELECT count(*) INTO v_n FROM public.users WHERE id = v_new AND terms_accepted_at = v_at AND privacy_accepted_at = v_at;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'both the terms and the privacy time are stored';
  SELECT count(*) INTO v_n FROM public.users WHERE terms_accepted_at IS NULL;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_before - 1 THEN 'ok   ' ELSE 'FAIL ' END || 'exactly one account changed';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_new, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_new::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT public.accept_terms() INTO v_at2;
  EXECUTE 'RESET ROLE';
  v_out := v_out || E'\n' || CASE WHEN v_at2 = v_at THEN 'ok   ' ELSE 'FAIL ' END || 'calling it again returns the first time';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_old, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_old::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT public.accept_terms() INTO v_at2;
  EXECUTE 'RESET ROLE';
  v_out := v_out || E'\n' || CASE WHEN v_at2 = v_old_at THEN 'ok   ' ELSE 'FAIL ' END || 'an earlier acceptance is not overwritten';

  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  EXECUTE 'SET LOCAL ROLE anon';
  BEGIN
    PERFORM public.accept_terms();
    v_err := 'no error';
  EXCEPTION WHEN OTHERS THEN
    v_err := SQLSTATE;
  END;
  EXECUTE 'RESET ROLE';
  v_out := v_out || E'\n' || CASE WHEN v_err = '42501' THEN 'ok   ' ELSE 'FAIL ' END || 'a signed-out visitor is refused (' || v_err || ')';

  EXECUTE $q$DROP FUNCTION public.accept_terms()$q$;
  SELECT count(*) INTO v_n FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='accept_terms';
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'the rollback removes the function';

  RAISE EXCEPTION 'DRYRUN RESULT (everything undone):%', v_out;
END
$test$;
