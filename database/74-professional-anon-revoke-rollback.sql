-- Rollback for 74-professional-anon-revoke.sql: restores the 15-column grant from 72.
GRANT SELECT (user_id, company_name, hide_company, job_title, bio, skills, years_experience, open_for_referrals, open_positions, rating, avg_reply_hours, referral_capacity, referrals_used, github_url, college) ON public.profiles_professional TO anon;
NOTIFY pgrst, 'reload schema';
