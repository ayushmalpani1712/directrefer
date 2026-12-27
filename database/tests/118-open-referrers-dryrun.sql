DO $t$
DECLARE
  v_out text := '';
  v_a uuid; v_b uuid; v_c uuid; v_pro uuid; v_rec uuid; v_n bigint; v_users integer; v_rows integer; v_open boolean; v_show boolean;
BEGIN
  SELECT count(*) INTO v_users FROM public.users;
  SELECT count(*) INTO v_rows FROM public.profiles_professional;


  CREATE OR REPLACE FUNCTION public.app_is_checked_professional(p_id uuid)
  RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path TO 'public', 'pg_temp'
  AS $f$
    SELECT EXISTS (
      SELECT 1 FROM public.users u
       WHERE u.id = p_id AND u.deleted_at IS NULL
         AND u.role IN ('job_seeker'::public.user_role, 'professional'::public.user_role)
         AND (u.professional_verified IS TRUE
              OR u.profile_reviewed_at IS NOT NULL
              OR (u.role = 'professional'::public.user_role
                  AND u.created_at < timestamptz '2026-12-27 00:00:00+05:30'
                  AND now() < public.app_professional_grace_ends()))
    );
  $f$;

  REVOKE ALL ON FUNCTION public.app_is_checked_professional(uuid) FROM PUBLIC, anon;
  GRANT EXECUTE ON FUNCTION public.app_is_checked_professional(uuid) TO authenticated;

  CREATE OR REPLACE FUNCTION public.app_is_approved_professional(p_id uuid)
  RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path TO 'public', 'pg_temp'
  AS $f$
    SELECT public.app_is_checked_professional(p_id)
        OR (public.app_is_individual(p_id) AND EXISTS (
              SELECT 1 FROM public.profiles_professional p
               WHERE p.user_id = p_id AND p.deleted_at IS NULL
                 AND btrim(coalesce(p.company_name, '')) <> ''
                 AND btrim(coalesce(p.job_title, '')) <> ''));
  $f$;

  CREATE OR REPLACE FUNCTION public.keep_unapproved_profile_hidden()
   RETURNS trigger
   LANGUAGE plpgsql
   SECURITY DEFINER
   SET search_path TO 'public', 'pg_temp'
  AS $f$
  BEGIN
    IF (NEW.show_on_find IS DISTINCT FROM false OR NEW.open_for_referrals IS TRUE)
       AND NOT public.app_is_checked_professional(NEW.user_id)
       AND NOT (public.app_is_individual(NEW.user_id)
                AND NEW.deleted_at IS NULL
                AND btrim(coalesce(NEW.company_name, '')) <> ''
                AND btrim(coalesce(NEW.job_title, '')) <> '') THEN
      NEW.show_on_find := false;
      NEW.open_for_referrals := false;
    END IF;
    RETURN NEW;
  END;
  $f$;



  SELECT (array_agg(u.id))[1], (array_agg(u.id))[2], (array_agg(u.id))[3] INTO v_a, v_b, v_c FROM (
    SELECT u.id FROM public.users u
     WHERE u.role = 'job_seeker' AND u.deleted_at IS NULL AND u.professional_verified IS NOT TRUE AND u.profile_reviewed_at IS NULL
       AND NOT EXISTS (SELECT 1 FROM public.profiles_professional p WHERE p.user_id = u.id)
     ORDER BY u.created_at LIMIT 3) u;
  SELECT u.id INTO v_pro FROM public.users u WHERE u.role = 'professional' AND u.deleted_at IS NULL AND u.created_at < timestamptz '2026-12-27 00:00:00+05:30' LIMIT 1;
  SELECT u.id INTO v_rec FROM public.users u WHERE u.role = 'recruiter' AND u.deleted_at IS NULL LIMIT 1;

  v_out := v_out || CASE WHEN v_a IS NOT NULL AND v_b IS NOT NULL AND v_c IS NOT NULL THEN 'ok   ' ELSE 'FAIL ' END || 'three plain job seeker accounts found for the test; ';
  v_out := v_out || CASE WHEN NOT public.app_is_approved_professional(v_a) AND NOT public.app_is_checked_professional(v_a) THEN 'ok   ' ELSE 'FAIL ' END || 'an account with no work details is not a referrer; ';
  v_out := v_out || CASE WHEN public.app_is_checked_professional(v_pro) IS NOT DISTINCT FROM (now() < public.app_professional_grace_ends()) THEN 'ok   ' ELSE 'FAIL ' END || 'older professional accounts keep the same rule as before; ';
  v_out := v_out || CASE WHEN NOT public.app_is_approved_professional(v_rec) THEN 'ok   ' ELSE 'FAIL ' END || 'a recruiter is never a referrer; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_a::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.profiles_job_seeker s WHERE s.is_open_to_work IS TRUE AND s.user_id <> v_a;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'without work details nobody can browse job seekers; ';
  BEGIN
    INSERT INTO public.profiles_professional (user_id, company_name, job_title, open_for_referrals, show_on_find) VALUES (v_a, 'Acme', 'Engineer', true, true);
    v_out := v_out || 'ok   a person can add company and job title and switch on in one step; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL could not add work details (' || SQLERRM || '); ';
  END;
  SELECT count(*) INTO v_n FROM public.profiles_job_seeker s WHERE s.is_open_to_work IS TRUE AND s.user_id <> v_a;
  v_out := v_out || CASE WHEN v_n > 0 THEN 'ok   ' ELSE 'FAIL ' END || 'with work details they can see job seekers who switched on being found (' || v_n || '); ';
  RESET ROLE;

  SELECT open_for_referrals, show_on_find INTO v_open, v_show FROM public.profiles_professional WHERE user_id = v_a;
  v_out := v_out || CASE WHEN v_open IS TRUE AND v_show IS TRUE THEN 'ok   ' ELSE 'FAIL ' END || 'they stay open and shown, with no verification; ';
  v_out := v_out || CASE WHEN public.app_is_approved_professional(v_a) AND public.app_available_for_referrals(v_a) THEN 'ok   ' ELSE 'FAIL ' END || 'they count as available for referrals; ';
  v_out := v_out || CASE WHEN public.app_referral_target_check(v_a) = 'ok' THEN 'ok   ' ELSE 'FAIL ' END || 'a request can be sent to them; ';
  v_out := v_out || CASE WHEN EXISTS (SELECT 1 FROM public.users WHERE id = v_a AND professional_verified IS NOT TRUE) THEN 'ok   ' ELSE 'FAIL ' END || 'they do not get the verified badge; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_b::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.profiles_professional (user_id, company_name, job_title, open_for_referrals, show_on_find) VALUES (v_b, 'Acme', '  ', true, true);
  RESET ROLE;
  SELECT open_for_referrals, show_on_find INTO v_open, v_show FROM public.profiles_professional WHERE user_id = v_b;
  v_out := v_out || CASE WHEN v_open IS FALSE AND v_show IS FALSE AND NOT public.app_is_approved_professional(v_b) THEN 'ok   ' ELSE 'FAIL ' END || 'company without a job title stays hidden and closed; ';
  v_out := v_out || CASE WHEN public.app_referral_target_check(v_b) = 'not_professional' THEN 'ok   ' ELSE 'FAIL ' END || 'no request can be sent to them; ';

  SET LOCAL ROLE authenticated;
  UPDATE public.profiles_professional SET job_title = 'Analyst', open_for_referrals = true, show_on_find = true WHERE user_id = v_b;
  RESET ROLE;
  SELECT open_for_referrals, show_on_find INTO v_open, v_show FROM public.profiles_professional WHERE user_id = v_b;
  v_out := v_out || CASE WHEN v_open IS TRUE AND v_show IS TRUE THEN 'ok   ' ELSE 'FAIL ' END || 'adding the job title and switching on works in one save; ';

  SET LOCAL ROLE authenticated;
  UPDATE public.profiles_professional SET company_name = '' WHERE user_id = v_b;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SELECT open_for_referrals, show_on_find INTO v_open, v_show FROM public.profiles_professional WHERE user_id = v_b;
  v_out := v_out || CASE WHEN v_open IS FALSE AND v_show IS FALSE AND NOT public.app_is_approved_professional(v_b) THEN 'ok   ' ELSE 'FAIL ' END || 'removing the company hides and closes the profile again; ';

  UPDATE public.profiles_professional SET company_name = '', job_title = '' WHERE user_id = v_a;
  UPDATE public.profiles_professional SET company_name = 'Acme', job_title = 'Engineer' WHERE user_id = v_a;
  SELECT open_for_referrals INTO v_open FROM public.profiles_professional WHERE user_id = v_a;
  v_out := v_out || CASE WHEN v_open IS FALSE THEN 'ok   ' ELSE 'FAIL ' END || 'filling work details back in does not switch anyone on by itself; ';

  v_out := v_out || CASE WHEN NOT public.app_is_approved_professional(v_c) THEN 'ok   ' ELSE 'FAIL ' END || 'other accounts are not affected; ';
  SELECT public.app_hide_unapproved_professionals() INTO v_n;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'the nightly tidy-up hides nobody who should stay (' || v_n || '); ';

  DELETE FROM public.profiles_professional WHERE user_id IN (v_a, v_b);
  v_out := v_out || CASE WHEN (SELECT count(*) FROM public.users) = v_users AND (SELECT count(*) FROM public.profiles_professional) = v_rows THEN 'ok   ' ELSE 'FAIL ' END || 'user and work rows are back to the starting counts; ';

  RAISE EXCEPTION 'DRYRUN %', v_out;
END $t$;
