export const REFERRAL_NEEDS = ['job_link', 'job_id', 'job_description', 'linkedin', 'notice_period'] as const

export type ReferralNeed = (typeof REFERRAL_NEEDS)[number]

export const REFERRAL_NEED_LABEL: Record<ReferralNeed, string> = {
  job_link: 'Job link',
  job_id: 'Job ID',
  job_description: 'Job description',
  linkedin: 'LinkedIn profile',
  notice_period: 'Notice period',
}

export const JOB_DESCRIPTION_MAX_LENGTH = 6000

export function cleanReferralNeeds(value: unknown): ReferralNeed[] {
  if (!Array.isArray(value)) return []
  return REFERRAL_NEEDS.filter((n) => value.includes(n))
}

export interface NeedsInput {
  jobLink?: string | null
  jobRef?: string | null
  jobDescription?: string | null
  linkedin?: string | null
  noticePeriod?: string | null
}

const filled = (v?: string | null) => !!v && v.trim().length > 0

export function needMet(need: ReferralNeed, input: NeedsInput): boolean {
  if (need === 'job_link') return filled(input.jobLink)
  if (need === 'job_id') return filled(input.jobRef)
  if (need === 'job_description') return filled(input.jobDescription)
  if (need === 'linkedin') return filled(input.linkedin)
  return filled(input.noticePeriod)
}

export function missingNeeds(needs: ReferralNeed[], input: NeedsInput): ReferralNeed[] {
  return needs.filter((n) => !needMet(n, input))
}

export function hasJobPointer(input: NeedsInput): boolean {
  return filled(input.jobLink) || filled(input.jobRef)
}

export function parseJobDescription(input: string | null | undefined): { text: string | null; error?: string } {
  const value = (input ?? '').replace(/\r\n/g, '\n').trim()
  if (!value) return { text: null }
  if (value.length > JOB_DESCRIPTION_MAX_LENGTH) return { text: null, error: `Keep the job description under ${JOB_DESCRIPTION_MAX_LENGTH} characters.` }
  return { text: value }
}
