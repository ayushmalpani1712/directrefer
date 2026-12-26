const IDENTITY_WORDS = new Set(['professional', 'job seeker', 'jobseeker', 'student', 'referrer', 'user', 'member'])
const COMPANY_PLACEHOLDERS = new Set(['company', 'company name', 'your company', 'n/a', 'na', 'none', '-'])

const norm = (v: string | null | undefined) => (v ?? '').replace(/\s+/g, ' ').trim()

export function cleanJobTitle(value: string | null | undefined): string {
  const v = norm(value)
  return IDENTITY_WORDS.has(v.toLowerCase()) ? '' : v
}

export function cleanCompanyName(value: string | null | undefined): string {
  const v = norm(value).replace(/^\[[^\]]*\]\s*/, '')
  return COMPANY_PLACEHOLDERS.has(v.toLowerCase()) ? '' : v
}
