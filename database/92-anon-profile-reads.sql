-- Migration 92: close two anonymous reads. APPLIED to production 2026-12-18 (backup Documents\DirectRefer-backups\2026-12-18\before-92-views.json).
-- 1. public_profiles: a visitor who is not signed in could list every user's
--    name, city and photo, job seekers included. Now such a visitor sees only
--    professionals who are shown on Find. Signed-in users and server code see
--    the same rows as before.
-- 2. professional_public_profiles: professionals who switched off "show on Find"
--    were still listed. Now they are left out.
-- Columns, column order and grants are unchanged.
-- Rollback: database/92-anon-profile-reads-rollback.sql

BEGIN;

CREATE OR REPLACE VIEW public.public_profiles AS
 SELECT id,
    full_name,
    slug,
    avatar_url,
    city,
    state,
    country,
    NULL::text AS linkedin,
    banner_theme,
    verified,
    professional_verified,
    work_email_verified,
    linkedin IS NOT NULL AND btrim(linkedin) <> ''::text AS has_linkedin
   FROM public.users u
  WHERE deleted_at IS NULL
    AND (
      CURRENT_USER <> 'anon'
      OR EXISTS (
        SELECT 1 FROM public.profiles_professional p
        WHERE p.user_id = u.id AND p.show_on_find IS NOT FALSE
      )
    );

CREATE OR REPLACE VIEW public.professional_public_profiles WITH (security_invoker = false) AS
 SELECT user_id,
        CASE
            WHEN hide_company IS TRUE THEN NULL::text
            ELSE company_name
        END AS company_name,
    hide_company,
    job_title,
    bio,
    skills,
    years_experience,
    open_for_referrals,
    open_positions,
    rating,
    avg_reply_hours,
    referral_capacity,
    referrals_used,
    github_url,
    college
   FROM public.profiles_professional p
  WHERE user_id IS NOT NULL
    AND show_on_find IS NOT FALSE;

COMMIT;
