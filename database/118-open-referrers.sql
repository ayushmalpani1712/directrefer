BEGIN;

CREATE OR REPLACE FUNCTION public.app_is_checked_professional(p_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.app_is_checked_professional(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.app_is_checked_professional(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.app_is_approved_professional(p_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT public.app_is_checked_professional(p_id)
      OR (public.app_is_individual(p_id) AND EXISTS (
            SELECT 1 FROM public.profiles_professional p
             WHERE p.user_id = p_id AND p.deleted_at IS NULL
               AND btrim(coalesce(p.company_name, '')) <> ''
               AND btrim(coalesce(p.job_title, '')) <> ''));
$$;

CREATE OR REPLACE FUNCTION public.keep_unapproved_profile_hidden()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$;

COMMIT;
