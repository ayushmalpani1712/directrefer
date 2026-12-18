-- Rollback for migration 96: every signed-in user can read all accounts again, as before.

BEGIN;

CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  u.id,
  u.full_name,
  u.slug,
  u.avatar_url,
  u.city,
  u.state,
  u.country,
  NULL::text AS linkedin,
  u.banner_theme,
  u.verified,
  u.professional_verified,
  u.work_email_verified,
  u.linkedin IS NOT NULL AND btrim(u.linkedin) <> ''::text AS has_linkedin
FROM public.users u
WHERE u.deleted_at IS NULL
  AND (CURRENT_USER <> 'anon'::name
       OR EXISTS (SELECT 1 FROM public.profiles_professional p
                  WHERE p.user_id = u.id AND p.show_on_find IS NOT FALSE));

DROP POLICY IF EXISTS users_select_scoped ON public.users;
CREATE POLICY users_select_public ON public.users
  FOR SELECT TO public
  USING (true);

ALTER FUNCTION public.auto_assign_slug() SECURITY INVOKER;

DROP FUNCTION IF EXISTS public.app_can_see_user(uuid);

COMMIT;
