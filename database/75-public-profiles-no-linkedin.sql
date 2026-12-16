-- ============================================================================
-- 75. public_profiles: no LinkedIn links for signed-out visitors
-- ============================================================================
-- public_profiles (55) is readable by anon and returned every user's LinkedIn
-- URL, while the professional page tells visitors "Profile links hidden until
-- you're accepted". The only signed-out use of the link was checking whether
-- one exists (the trust label), so the view now returns has_linkedin instead.
--
-- CREATE OR REPLACE keeps the view's grants and owner. The linkedin column
-- stays, always NULL, so a client still asking for it keeps working; it can be
-- dropped later. Signed-in pages read users.linkedin under users' own rules
-- and are not affected.
--
-- Rollback: 75-public-profiles-no-linkedin-rollback.sql
-- ============================================================================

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
  (u.linkedin IS NOT NULL AND btrim(u.linkedin) <> '') AS has_linkedin
FROM public.users u
WHERE u.deleted_at IS NULL;

NOTIFY pgrst, 'reload schema';

SELECT count(*) FILTER (WHERE linkedin IS NOT NULL) AS links_exposed,
       count(*) FILTER (WHERE has_linkedin) AS users_with_linkedin,
       count(*) AS rows
FROM public.public_profiles;
