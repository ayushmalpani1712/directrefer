DO $t$
DECLARE
  v_out text := '';
  v_n bigint; v_dir bigint; v_bad bigint; v_profiles bigint;
BEGIN
  SELECT count(*) INTO v_profiles FROM public.profiles_professional;

  CREATE OR REPLACE VIEW public.public_referrer_list
  WITH (security_invoker = false, security_barrier = true) AS
  SELECT
    p.user_id,
    u.full_name,
    u.slug,
    u.city,
    u.state,
    p.job_title,
    p.company_name,
    p.company_logo_url,
    p.open_to_freshers,
    COALESCE(u.work_email_verified, false) AS work_email_verified,
    (u.last_login_at IS NOT NULL AND u.last_login_at > now() - interval '8 days') AS active_this_week
  FROM public.profiles_professional p
  JOIN public.users u ON u.id = p.user_id
  WHERE p.open_for_referrals IS TRUE
    AND p.show_on_find IS NOT FALSE
    AND p.hide_company IS NOT TRUE
    AND p.deleted_at IS NULL
    AND u.deleted_at IS NULL
    AND u.status IS DISTINCT FROM 'suspended'
    AND u.is_demo IS NOT TRUE
    AND u.role::text <> 'admin'
    AND u.email !~* '(e2e|@example\.|mailinator|\.test$)'
    AND btrim(COALESCE(u.full_name, '')) <> ''
    AND btrim(COALESCE(p.company_name, '')) <> ''
    AND btrim(COALESCE(p.job_title, '')) <> ''
    AND (u.last_login_at IS NULL OR u.last_login_at > now() - interval '15 days')
    AND (SELECT count(*) FROM public.referrals r
          WHERE r.professional_id = p.user_id AND r.deleted_at IS NULL
            AND ((r.status = 'pending' AND r.created_at < now() - interval '7 days')
              OR (r.status = 'expired' AND r.pipeline_stage = 'expired' AND r.updated_at > now() - interval '30 days'))) < 2;
  
  REVOKE ALL ON public.public_referrer_list FROM PUBLIC, anon, authenticated;
  GRANT SELECT ON public.public_referrer_list TO anon, authenticated;

  SELECT count(*) INTO v_n FROM public.public_referrer_list;
  v_out := v_out || 'rows ' || v_n || '; ';

  SELECT count(*) INTO v_bad FROM public.public_referrer_list l JOIN public.users u ON u.id = l.user_id
   WHERE u.deleted_at IS NOT NULL OR u.status = 'suspended' OR u.is_demo IS TRUE OR u.role::text = 'admin' OR u.email ~* '(e2e|@example\.|mailinator|\.test$)';
  v_out := v_out || CASE WHEN v_bad = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'no deleted, suspended, demo, admin or test account is listed; ';

  SELECT count(*) INTO v_bad FROM public.public_referrer_list l JOIN public.profiles_professional p ON p.user_id = l.user_id
   WHERE p.open_for_referrals IS NOT TRUE OR p.show_on_find IS FALSE OR p.hide_company IS TRUE OR p.deleted_at IS NOT NULL
      OR btrim(COALESCE(p.company_name, '')) = '' OR btrim(COALESCE(p.job_title, '')) = '';
  v_out := v_out || CASE WHEN v_bad = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'nobody paused, hidden, company-hidden or incomplete is listed; ';

  SELECT count(*) INTO v_bad FROM public.public_referrer_list l JOIN public.users u ON u.id = l.user_id
   WHERE u.last_login_at <= now() - interval '15 days';
  v_out := v_out || CASE WHEN v_bad = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'nobody away for more than 14 days is listed; ';

  SELECT count(*) INTO v_bad FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'public_referrer_list'
     AND column_name NOT IN ('user_id', 'full_name', 'slug', 'city', 'state', 'job_title', 'company_name', 'company_logo_url', 'open_to_freshers', 'work_email_verified', 'active_this_week');
  v_out := v_out || CASE WHEN v_bad = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'only the 11 planned columns are exposed, no email, phone or login time; ';

  v_out := v_out || CASE WHEN has_table_privilege('anon', 'public.public_referrer_list', 'SELECT') AND NOT has_table_privilege('anon', 'public.public_referrer_list', 'INSERT') THEN 'ok   ' ELSE 'FAIL ' END || 'visitors can read and cannot write; ';

  SELECT count(*) INTO v_n FROM public.profiles_professional;
  v_out := v_out || CASE WHEN v_n = v_profiles THEN 'ok   ' ELSE 'FAIL ' END || 'no profile was added or removed; ';

  RAISE EXCEPTION 'DRYRUN %', v_out;
END
$t$;
