BEGIN;

CREATE OR REPLACE FUNCTION public.app_is_approved_professional(p_id uuid)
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

CREATE OR REPLACE FUNCTION public.keep_unapproved_profile_hidden()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF (NEW.show_on_find IS DISTINCT FROM false OR NEW.open_for_referrals IS TRUE)
     AND NOT public.app_is_approved_professional(NEW.user_id) THEN
    NEW.show_on_find := false;
    NEW.open_for_referrals := false;
  END IF;
  RETURN NEW;
END;
$function$;

DROP FUNCTION IF EXISTS public.app_is_checked_professional(uuid);

UPDATE public.profiles_professional p
   SET show_on_find = false, open_for_referrals = false
 WHERE (p.show_on_find IS DISTINCT FROM false OR p.open_for_referrals IS TRUE)
   AND NOT public.app_is_approved_professional(p.user_id);

COMMIT;
