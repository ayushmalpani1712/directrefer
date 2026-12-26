import type { ProfileKind } from '@/data/constants'

export interface OnboardingItem {
  id: string
  label: string
  hint: string
  href: string
  done: boolean
}

export interface OnboardingData {
  name?: string
  headline?: string
  skills?: string[]
  experienceCount?: number
  hasResume?: boolean
  requestCount?: number
  company?: string
  jobTitle?: string
  bio?: string
  openPositions?: string[]
  referralPolicy?: string
  openForReferrals?: boolean
  jobCount?: number
}

export interface OnboardingResult {
  items: OnboardingItem[]
  pct: number
  complete: boolean
  next?: OnboardingItem
}

function seeker(d: OnboardingData): OnboardingItem[] {
  return [
    { id: 'headline', label: 'Add a headline', hint: 'One line on what you do and want next.', href: '/app/profile?section=looking', done: !!d.headline?.trim() },
    { id: 'skills', label: 'Add at least 3 skills', hint: 'Professionals match you on skills.', href: '/app/profile?section=looking', done: (d.skills?.length ?? 0) >= 3 },
    { id: 'experience', label: 'Add your experience', hint: 'A job, internship or project.', href: '/app/profile?section=looking', done: (d.experienceCount ?? 0) > 0 },
    { id: 'resume', label: 'Upload your resume', hint: 'Professionals read it before they refer you.', href: '/app/profile?section=looking', done: !!d.hasResume },
    { id: 'first_request', label: 'Send your first request', hint: 'Find someone at a company you want to join.', href: '/app/professionals', done: (d.requestCount ?? 0) > 0 },
  ]
}

function professional(d: OnboardingData): OnboardingItem[] {
  return [
    { id: 'company', label: 'Add your company and role', hint: 'Candidates search by company.', href: '/app/profile?section=work', done: !!d.company?.trim() && !!d.jobTitle?.trim() },
    { id: 'bio', label: 'Write a short bio', hint: 'What you do and how you can help.', href: '/app/profile?section=work', done: (d.bio?.trim().length ?? 0) >= 50 },
    { id: 'skills', label: 'Add at least 3 skills', hint: 'Helps the right candidates find you.', href: '/app/profile?section=work', done: (d.skills?.length ?? 0) >= 3 },
    { id: 'positions', label: 'List roles you can refer for', hint: 'Candidates ask for these roles.', href: '/app/profile?section=work', done: (d.openPositions?.length ?? 0) > 0 },
    { id: 'policy', label: 'Set your referral policy', hint: 'Tell candidates what you look for.', href: '/app/profile?section=work', done: !!d.referralPolicy?.trim() },
    { id: 'open', label: 'Turn on referral requests', hint: 'You choose how many a month.', href: '/app/profile?section=work', done: !!d.openForReferrals },
  ]
}

function recruiter(d: OnboardingData): OnboardingItem[] {
  return [
    { id: 'company', label: 'Complete your company profile', hint: 'Candidates see this on every job.', href: '/recruiter/profile', done: !!d.company?.trim() },
    { id: 'job', label: 'Post your first job', hint: 'Takes about two minutes.', href: '/recruiter/jobs', done: (d.jobCount ?? 0) > 0 },
  ]
}

export function onboardingFor(role: ProfileKind | null, data: OnboardingData): OnboardingResult {
  const items = role === 'student' ? seeker(data) : role === 'professional' ? professional(data) : role === 'recruiter' ? recruiter(data) : []
  const done = items.filter((i) => i.done).length
  const pct = items.length ? Math.round((done / items.length) * 100) : 100
  return { items, pct, complete: done === items.length, next: items.find((i) => !i.done) }
}

export const ESSENTIAL_IDS: Record<'student' | 'professional', string[]> = {
  student: ['headline', 'skills', 'experience', 'resume'],
  professional: ['company', 'bio', 'skills', 'positions', 'policy'],
}
