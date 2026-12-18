-- Rollback for migration 92: restores both views exactly as they were before it.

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
  WHERE deleted_at IS NULL;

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
  WHERE user_id IS NOT NULL;

COMMIT;
