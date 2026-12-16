-- Rollback for 75: puts the LinkedIn URL back in public_profiles (has_linkedin
-- cannot be removed with CREATE OR REPLACE, so it stays as an extra column).
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  u.id,
  u.full_name,
  u.slug,
  u.avatar_url,
  u.city,
  u.state,
  u.country,
  u.linkedin,
  u.banner_theme,
  u.verified,
  u.professional_verified,
  u.work_email_verified,
  (u.linkedin IS NOT NULL AND btrim(u.linkedin) <> '') AS has_linkedin
FROM public.users u
WHERE u.deleted_at IS NULL;

NOTIFY pgrst, 'reload schema';
