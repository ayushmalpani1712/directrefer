-- Restores the three functions exactly as they were before migration 91.
BEGIN;

CREATE OR REPLACE FUNCTION public.admin_toggle_show_on_find(p_user_id uuid, p_show boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
BEGIN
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
  -- Ensure row exists with safe defaults for all NOT NULL columns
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

  -- Dynamically set the requested field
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
  -- Ensure row exists with safe defaults for all NOT NULL columns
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

  -- Dynamically set the requested field
  EXECUTE format(
    'UPDATE profiles_professional SET %I = $1 WHERE user_id = $2',
    p_field
  ) USING p_value, p_user_id;
END;
$function$
;

COMMIT;
