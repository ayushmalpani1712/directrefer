-- Rollback for migration 98. Dropping saved_candidates deletes every stored "Save candidate" choice.

BEGIN;

DROP TRIGGER IF EXISTS trg_0_pro_admin_hidden ON public.profiles_professional;
DROP FUNCTION IF EXISTS public.keep_admin_profile_hidden();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role text := new.raw_user_meta_data ->> 'role';
BEGIN
  INSERT INTO public.users (id, full_name, email, role, avatar_url)
  VALUES (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(new.email, '@', 1)
    ),
    new.email,
    CASE WHEN v_role IN ('job_seeker', 'professional', 'recruiter')
         THEN v_role::user_role ELSE 'job_seeker'::user_role END,
    coalesce(new.raw_user_meta_data ->> 'avatar_url', null)
  );
  return new;
END;
$function$;

DROP TABLE IF EXISTS public.saved_candidates;

COMMIT;
