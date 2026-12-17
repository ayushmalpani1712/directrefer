-- Migration 91: lock down the settings-switch functions. APPLIED to production 2026-12-18 (backup Documents\DirectRefer-backups\2026-12-18-before-91).
-- Before this, any signed-in user could call upsert_professional_toggle,
-- upsert_jobseeker_toggle or admin_toggle_show_on_find with someone else's id
-- and flip that person's switches (for example hide a professional from search),
-- and could set any yes/no column on their own profile. Now a user can change
-- only their own switches, admins can change anyone's, and only the listed
-- switch columns are accepted. Function names, arguments and grants are unchanged.
-- Rollback: database/91-toggle-functions-guard-rollback.sql

BEGIN;

CREATE OR REPLACE FUNCTION public.admin_toggle_show_on_find(p_user_id uuid, p_show boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can do this.' USING ERRCODE = '42501';
  END IF;
  UPDATE profiles_professional SET show_on_find = p_show WHERE user_id = p_user_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.upsert_jobseeker_toggle(p_user_id uuid, p_field text, p_value boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role'
     AND (auth.uid() IS NULL OR (auth.uid() <> p_user_id AND NOT public.is_admin())) THEN
    RAISE EXCEPTION 'You can only change your own settings.' USING ERRCODE = '42501';
  END IF;
  IF p_field IS NULL OR p_field NOT IN ('is_open_to_work') THEN
    RAISE EXCEPTION 'This setting cannot be changed here.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO profiles_job_seeker (
    user_id, headline, is_open_to_work, skills,
    preferred_role, preferred_companies, portfolio_url, github_url, website,
    experience, education, languages, certifications, achievements, projects,
    resume_url, resume_name, resume_size_bytes, experience_years, college, qualification, graduation_year
  ) VALUES (
    p_user_id, '', false, '{}',
    '', '{}', '', '', '',
    '[]', '[]', '[]', '[]', '[]', '[]',
    '', '', 0, 0, '', '', 0
  )
  ON CONFLICT (user_id) DO NOTHING;
  EXECUTE format(
    'UPDATE profiles_job_seeker SET %I = $1 WHERE user_id = $2',
    p_field
  ) USING p_value, p_user_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.upsert_professional_toggle(p_user_id uuid, p_field text, p_value boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role'
     AND (auth.uid() IS NULL OR (auth.uid() <> p_user_id AND NOT public.is_admin())) THEN
    RAISE EXCEPTION 'You can only change your own settings.' USING ERRCODE = '42501';
  END IF;
  IF p_field IS NULL OR p_field NOT IN ('open_for_referrals', 'is_open_to_work', 'show_on_find', 'hide_company') THEN
    RAISE EXCEPTION 'This setting cannot be changed here.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO profiles_professional (
    user_id, company_name, job_title, department, years_experience,
    open_for_referrals, is_open_to_work, referral_capacity, referrals_used,
    referral_policy, bio, skills, open_positions,
    response_rate, avg_reply_hours, success_rate, rating, review_count, github_url
  ) VALUES (
    p_user_id, '', '', '', 0,
    false, false, 5, 0,
    '', '', '{}', '{}',
    0, 24, 0, 0, 0, ''
  )
  ON CONFLICT (user_id) DO NOTHING;
  EXECUTE format(
    'UPDATE profiles_professional SET %I = $1 WHERE user_id = $2',
    p_field
  ) USING p_value, p_user_id;
END;
$function$
;

COMMIT;
