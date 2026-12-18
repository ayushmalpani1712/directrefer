export const PROFESSIONAL_PUBLIC_SELECT =
  'user_id, company_name, hide_company, job_title, bio, skills, years_experience, open_for_referrals, open_positions, rating, avg_reply_hours, referral_capacity, referrals_used, github_url, college' as const

export const PROFESSIONAL_PUBLIC_COLUMNS = PROFESSIONAL_PUBLIC_SELECT.split(', ')

export const PROFESSIONAL_PUBLIC_VIEW = 'professional_public_profiles'
export const PROFESSIONAL_DIRECTORY_VIEW = 'professional_directory'
export const PUBLIC_JOBS_VIEW = 'public_jobs'
