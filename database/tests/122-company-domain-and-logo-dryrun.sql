DO $t$
DECLARE
  v_out text := '';
  v_pro uuid; v_other uuid; v_n bigint; v_before bigint; v_text text; v_logo text;
BEGIN
  SELECT count(*) INTO v_before FROM public.profiles_professional;
  SELECT p.user_id INTO v_pro FROM public.profiles_professional p JOIN public.users u ON u.id = p.user_id
   WHERE u.role <> 'admin' AND p.deleted_at IS NULL AND p.open_for_referrals AND p.show_on_find
     AND p.hide_company IS NOT TRUE
     AND btrim(coalesce(p.company_name, '')) <> '' AND btrim(coalesce(p.job_title, '')) <> ''
   ORDER BY u.created_at DESC LIMIT 1;
  SELECT u.id INTO v_other FROM public.users u WHERE u.deleted_at IS NULL AND u.id <> v_pro AND u.role <> 'admin' ORDER BY u.created_at LIMIT 1;
  v_out := v_out || CASE WHEN v_pro IS NOT NULL AND v_other IS NOT NULL THEN 'ok   ' ELSE 'FAIL ' END || 'test accounts found; ';

  ALTER TABLE public.profiles_professional ADD COLUMN IF NOT EXISTS company_domain text;
  ALTER TABLE public.profiles_professional DROP CONSTRAINT IF EXISTS profiles_professional_company_domain_check;
  ALTER TABLE public.profiles_professional ADD CONSTRAINT profiles_professional_company_domain_check
    CHECK (company_domain IS NULL OR (char_length(company_domain) BETWEEN 4 AND 100
           AND company_domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$'));
  ALTER TABLE public.profiles_professional ADD COLUMN IF NOT EXISTS company_logo_url text
    GENERATED ALWAYS AS (CASE WHEN company_domain IS NULL THEN NULL ELSE '/api/company?logo=' || company_domain END) STORED;
  GRANT INSERT (company_domain), UPDATE (company_domain) ON public.profiles_professional TO authenticated;
  
  CREATE OR REPLACE VIEW public.professional_directory
  WITH (security_invoker = false, security_barrier = true) AS
  SELECT
    p.user_id,
    CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
         THEN NULL::text ELSE p.company_name END AS company_name,
    p.job_title,
    p.department,
    p.years_experience,
    p.open_for_referrals,
    p.referral_capacity,
    p.referrals_used,
    p.referral_policy,
    p.bio,
    p.skills,
    p.response_rate,
    p.avg_reply_hours,
    p.success_rate,
    p.rating,
    p.review_count,
    p.github_url,
    p.open_positions,
    p.is_open_to_work,
    p.college,
    p.banner_style,
    p.show_on_find,
    p.avatar_color,
    p.capacity_reset_at,
    p.profile_completeness,
    p.deleted_at,
    p.updated_at,
    p.hide_company,
    p.languages,
    CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
         THEN NULL::jsonb ELSE p.experience END AS experience,
    btrim(COALESCE(p.company_name, ''::text)) <> ''::text AND btrim(COALESCE(p.job_title, ''::text)) <> ''::text AS listed,
    p.referral_needs,
    CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
         THEN NULL::text ELSE p.company_domain END AS company_domain,
    CASE WHEN p.hide_company IS TRUE AND NOT public.app_pro_link(p.user_id, true)
         THEN NULL::text ELSE p.company_logo_url END AS company_logo_url
  FROM public.profiles_professional p
  WHERE p.user_id IS NOT NULL
    AND auth.uid() IS NOT NULL
    AND (p.show_on_find IS NOT FALSE OR public.app_pro_link(p.user_id, false));

  SELECT count(*) INTO v_n FROM public.profiles_professional;
  v_out := v_out || CASE WHEN v_n = v_before THEN 'ok   ' ELSE 'FAIL ' END || 'no profile rows added or removed (' || v_n || '); ';
  SELECT count(*) INTO v_n FROM public.profiles_professional WHERE company_domain IS NOT NULL OR company_logo_url IS NOT NULL;
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'existing profiles start with no website and no logo; ';
  SELECT count(*) INTO v_n FROM information_schema.role_table_grants WHERE table_schema = 'public' AND table_name = 'professional_directory' AND grantee = 'anon';
  v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'signed-out visitors still have no access to the directory; ';

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_pro, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_pro::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.profiles_professional SET company_domain = 'tinystartup.io' WHERE user_id = v_pro;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_out := v_out || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'a referrer can save their own company website; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'FAIL website save raised (' || SQLERRM || '); ';
  END;
  BEGIN
    UPDATE public.profiles_professional SET company_domain = 'https://evil.example/x.png' WHERE user_id = v_pro;
    v_out := v_out || 'FAIL a full link was accepted as a website; ';
  EXCEPTION WHEN check_violation THEN v_out := v_out || 'ok   a full link is refused, only a bare website name is kept; ';
            WHEN OTHERS THEN v_out := v_out || 'FAIL full link raised something else (' || SQLERRM || '); ';
  END;
  BEGIN
    UPDATE public.profiles_professional SET company_domain = 'Tiny Startup' WHERE user_id = v_pro;
    v_out := v_out || 'FAIL plain words were accepted as a website; ';
  EXCEPTION WHEN check_violation THEN v_out := v_out || 'ok   plain words are refused as a website; ';
            WHEN OTHERS THEN v_out := v_out || 'FAIL plain words raised something else (' || SQLERRM || '); ';
  END;
  BEGIN
    UPDATE public.profiles_professional SET company_logo_url = 'https://evil.example/track.png' WHERE user_id = v_pro;
    v_out := v_out || 'FAIL the logo address could be set by hand; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'ok   nobody can set the logo address by hand; ';
  END;
  BEGIN
    UPDATE public.profiles_professional SET company_domain = 'other.example' WHERE user_id = v_other;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'a referrer cannot change someone else''s website; ';
  EXCEPTION WHEN OTHERS THEN v_out := v_out || 'ok   changing someone else''s website is refused; ';
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_other::text, true);
  SET LOCAL ROLE authenticated;
  SELECT company_domain, company_logo_url INTO v_text, v_logo FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN v_text = 'tinystartup.io' AND v_logo = '/api/company?logo=tinystartup.io' THEN 'ok   ' ELSE 'FAIL ' END || 'other members see the website and a logo address on our own site (' || coalesce(v_logo, 'none') || '); ';
  SELECT count(*) INTO v_n FROM public.professional_directory;
  v_out := v_out || CASE WHEN v_n > 0 THEN 'ok   ' ELSE 'FAIL ' END || 'the directory still lists referrers (' || v_n || '); ';
  RESET ROLE;

  UPDATE public.profiles_professional SET hide_company = true WHERE user_id = v_pro;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_other::text, true);
  SET LOCAL ROLE authenticated;
  SELECT company_domain, company_logo_url INTO v_text, v_logo FROM public.professional_directory WHERE user_id = v_pro;
  v_out := v_out || CASE WHEN (v_text IS NULL AND v_logo IS NULL) OR public.app_pro_link(v_pro, true) THEN 'ok   ' ELSE 'FAIL ' END || 'a hidden company also hides its website and logo; ';
  RESET ROLE;

  SET LOCAL ROLE anon;
  BEGIN
    SELECT count(*) INTO v_n FROM public.professional_directory;
    v_out := v_out || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'a signed-out visitor sees nothing in the directory (' || v_n || '); ';
  EXCEPTION WHEN insufficient_privilege THEN v_out := v_out || 'ok   a signed-out visitor cannot read the directory; ';
  END;
  RESET ROLE;

  RAISE EXCEPTION 'DRYRUN %', v_out;
END
$t$;
