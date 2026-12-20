BEGIN;

CREATE FUNCTION public.shared_job_seeker(p_code text) RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
      'id', u.id,
      'full_name', u.full_name,
      'city', u.city,
      'state', u.state,
      'headline', s.headline,
      'preferred_role', s.preferred_role,
      'is_open_to_work', s.is_open_to_work,
      'experience_years', s.experience_years,
      'skills', to_jsonb(s.skills),
      'experience', s.experience,
      'education', s.education,
      'projects', s.projects,
      'certifications', s.certifications,
      'achievements', s.achievements,
      'about', s.why_me)
    FROM public.share_links l
    JOIN public.users u ON u.id = l.owner_id
    JOIN public.profiles_job_seeker s ON s.user_id = u.id
   WHERE p_code ~ '^[0-9a-f]{10}$'
     AND l.code = p_code
     AND l.kind = 'profile'
     AND l.path = '/job-seekers/' || u.id::text
     AND u.role::text = 'job_seeker'
     AND u.status::text = 'active'
     AND u.deleted_at IS NULL
     AND s.deleted_at IS NULL;
$$;

CREATE FUNCTION public.delete_share_link(p_code text) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_n integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in first' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.share_links WHERE code = p_code AND owner_id = auth.uid();
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.shared_job_seeker(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_share_link(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shared_job_seeker(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_share_link(text) TO authenticated;

DO $t$
DECLARE v_js uuid; v_pro uuid; v_other uuid; r jsonb; out text := ''; ok boolean;
BEGIN
  SELECT u.id INTO v_js FROM public.users u JOIN public.profiles_job_seeker s ON s.user_id=u.id WHERE u.role::text='job_seeker' AND u.deleted_at IS NULL AND u.email ~* 'e2e' LIMIT 1;
  SELECT u.id INTO v_pro FROM public.users u WHERE u.role::text='professional' AND u.email ~* '\.test$' LIMIT 1;
  SELECT u.id INTO v_other FROM public.users u WHERE u.role::text='job_seeker' AND u.id<>v_js LIMIT 1;
  INSERT INTO public.share_links(code, owner_id, kind, path, label) VALUES
    ('aaaaaaaaa1', v_js, 'profile', '/job-seekers/'||v_js, 't'),
    ('aaaaaaaaa2', v_js, 'job', '/jobs/'||v_js, 't'),
    ('aaaaaaaaa3', v_js, 'profile', '/job-seekers/'||v_other, 't'),
    ('aaaaaaaaa4', v_pro, 'profile', '/job-seekers/'||v_pro, 't');
  SET LOCAL ROLE anon;
  r := public.shared_job_seeker('aaaaaaaaa1');
  out := out || ' 1 own profile link returns the owner=' || ((r->>'id')::uuid = v_js);
  out := out || ' | 2 no private keys=' || (NOT (r ?| array['email','mobile','resume_url','resume_text','linkedin','screening_score','github_url','portfolio_url']));
  out := out || ' | 3 job link gives nothing=' || (public.shared_job_seeker('aaaaaaaaa2') IS NULL);
  out := out || ' | 4 link to another person gives nothing=' || (public.shared_job_seeker('aaaaaaaaa3') IS NULL);
  out := out || ' | 5 professional owner gives nothing=' || (public.shared_job_seeker('aaaaaaaaa4') IS NULL);
  out := out || ' | 6 unknown or malformed code gives nothing=' || (public.shared_job_seeker('bbbbbbbbbb') IS NULL AND public.shared_job_seeker('x') IS NULL AND public.shared_job_seeker(NULL) IS NULL);
  BEGIN PERFORM public.delete_share_link('aaaaaaaaa1'); ok := false; EXCEPTION WHEN insufficient_privilege THEN ok := true; END;
  out := out || ' | 7 signed-out cannot delete=' || ok;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other, 'role','authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_other::text, true);
  SET LOCAL ROLE authenticated;
  out := out || ' | 8 someone else cannot delete=' || (public.delete_share_link('aaaaaaaaa1') = false);
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_js, 'role','authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_js::text, true);
  SET LOCAL ROLE authenticated;
  out := out || ' | 9 owner deletes=' || public.delete_share_link('aaaaaaaaa1');
  RESET ROLE;
  SET LOCAL ROLE anon;
  out := out || ' | 10 deleted link gives nothing=' || (public.shared_job_seeker('aaaaaaaaa1') IS NULL);
  RESET ROLE;
  UPDATE public.share_links SET code='aaaaaaaaa5' WHERE code='aaaaaaaaa3';
  RAISE EXCEPTION 'RESULTS:%', out;
END $t$;
ROLLBACK;
