-- Dry-run for migration 99. Applies it, checks it, applies the rollback, checks that,
-- then raises so the whole transaction is undone. Nothing is kept.
DO $test$
DECLARE
  v_out text := '';
  v_n int;
  v_total int;
  v_admin uuid;
  v_other uuid;
BEGIN
  SELECT count(*) INTO v_total FROM public.users;
  SELECT id INTO v_admin FROM public.users WHERE role = 'admin' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;
  SELECT id INTO v_other FROM public.users WHERE role <> 'admin' AND deleted_at IS NULL ORDER BY created_at LIMIT 1;

  EXECUTE $q$DROP VIEW public.admin_users$q$;
  EXECUTE $q$ALTER TABLE public.users DROP COLUMN public_profile$q$;
  EXECUTE $q$CREATE VIEW public.admin_users WITH (security_invoker = false) AS
  SELECT id, full_name, email, mobile, role, avatar_url, city, state, country, linkedin, status, verified, created_at, updated_at, search_vector, email_verified, is_demo, last_login_at, work_email, work_email_verified, work_verification_method, professional_verified, recruiter_verified, active_workspace, id_card_url, id_card_submitted_at, slug, referred_by, invite_code_used, referral_priority, successful_invites, activity_status, notification_preferences, banner_gradient, banner_theme, terms_accepted_at, privacy_accepted_at, marketing_consent, data_retention_until, deleted_at, consent_version, terms_version, privacy_version
  FROM public.users
  WHERE public.is_admin()$q$;
  EXECUTE $q$REVOKE ALL ON public.admin_users FROM PUBLIC, anon, authenticated$q$;
  EXECUTE $q$GRANT SELECT ON public.admin_users TO authenticated$q$;
  EXECUTE $q$GRANT ALL ON public.admin_users TO service_role$q$;

  SELECT count(*) INTO v_n FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='public_profile';
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'users.public_profile is gone';
  SELECT count(*) INTO v_n FROM information_schema.columns WHERE table_schema='public' AND table_name='users';
  v_out := v_out || E'\n' || CASE WHEN v_n = 43 THEN 'ok   ' ELSE 'FAIL ' END || 'users has 43 columns (was 44)';
  SELECT count(*) INTO v_n FROM information_schema.columns WHERE table_schema='public' AND table_name='admin_users';
  v_out := v_out || E'\n' || CASE WHEN v_n = 43 THEN 'ok   ' ELSE 'FAIL ' END || 'admin_users has 43 columns, all of the old ones but public_profile';
  v_out := v_out || E'\n' || CASE WHEN (SELECT reloptions::text FROM pg_class WHERE oid='public.admin_users'::regclass) = '{security_invoker=false}' THEN 'ok   ' ELSE 'FAIL ' END || 'admin_users keeps its option';
  v_out := v_out || E'\n' || CASE WHEN has_table_privilege('authenticated','public.admin_users','SELECT') AND NOT has_table_privilege('authenticated','public.admin_users','INSERT') THEN 'ok   ' ELSE 'FAIL ' END || 'signed-in users can only read admin_users';
  v_out := v_out || E'\n' || CASE WHEN NOT has_table_privilege('anon','public.admin_users','SELECT') THEN 'ok   ' ELSE 'FAIL ' END || 'signed-out visitors cannot read admin_users';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.admin_users;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_total THEN 'ok   ' ELSE 'FAIL ' END || 'an admin reads every user through admin_users';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.admin_users;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_n = 0 THEN 'ok   ' ELSE 'FAIL ' END || 'a non-admin reads nothing through admin_users';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_n FROM public.users WHERE id = v_other;
  RESET ROLE;
  v_out := v_out || E'\n' || CASE WHEN v_n = 1 THEN 'ok   ' ELSE 'FAIL ' END || 'a user still reads their own row';

  EXECUTE $q$DROP VIEW public.admin_users$q$;
  EXECUTE $q$ALTER TABLE public.users ADD COLUMN public_profile boolean DEFAULT true$q$;
  EXECUTE $q$GRANT SELECT (public_profile), INSERT (public_profile), UPDATE (public_profile) ON public.users TO authenticated$q$;
  EXECUTE $q$CREATE VIEW public.admin_users WITH (security_invoker = false) AS
  SELECT id, full_name, email, mobile, role, avatar_url, city, state, country, linkedin, status, verified, created_at, updated_at, search_vector, email_verified, is_demo, last_login_at, work_email, work_email_verified, work_verification_method, professional_verified, recruiter_verified, active_workspace, id_card_url, id_card_submitted_at, slug, referred_by, invite_code_used, referral_priority, successful_invites, public_profile, activity_status, notification_preferences, banner_gradient, banner_theme, terms_accepted_at, privacy_accepted_at, marketing_consent, data_retention_until, deleted_at, consent_version, terms_version, privacy_version
  FROM public.users
  WHERE public.is_admin()$q$;
  EXECUTE $q$REVOKE ALL ON public.admin_users FROM PUBLIC, anon, authenticated$q$;
  EXECUTE $q$GRANT SELECT ON public.admin_users TO authenticated$q$;
  EXECUTE $q$GRANT ALL ON public.admin_users TO service_role$q$;

  EXECUTE $q$SELECT count(*) FROM public.users WHERE public_profile IS TRUE$q$ INTO v_n;
  v_out := v_out || E'\n' || CASE WHEN v_n = v_total THEN 'ok   ' ELSE 'FAIL ' END || 'rollback: the column is back and true for every user';
  SELECT count(*) INTO v_n FROM information_schema.columns WHERE table_schema='public' AND table_name='admin_users';
  v_out := v_out || E'\n' || CASE WHEN v_n = 44 THEN 'ok   ' ELSE 'FAIL ' END || 'rollback: admin_users has its 44 columns again';
  v_out := v_out || E'\n' || CASE WHEN has_column_privilege('authenticated','public.users','public_profile','SELECT') AND has_column_privilege('authenticated','public.users','public_profile','UPDATE') THEN 'ok   ' ELSE 'FAIL ' END || 'rollback: column grants restored';
  v_out := v_out || E'\n' || CASE WHEN has_table_privilege('authenticated','public.admin_users','SELECT') AND NOT has_table_privilege('anon','public.admin_users','SELECT') THEN 'ok   ' ELSE 'FAIL ' END || 'rollback: admin_users grants restored';

  RAISE EXCEPTION 'RESULTS:%', v_out;
END
$test$;
