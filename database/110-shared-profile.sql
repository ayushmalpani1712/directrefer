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

COMMIT;
