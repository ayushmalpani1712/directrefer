import type { ReferralStatus } from '@/data/constants'

export const REFERRAL_STAGES = ['Sent', 'In review', 'Accepted', 'Referred', 'Applied'] as const

export interface ReferralProgress {
  done: number
  ended: 'declined' | 'withdrawn' | 'expired' | null
}

const DONE: Record<ReferralStatus, number> = {
  requested: 1,
  under_review: 2,
  accepted: 3,
  referral_submitted: 4,
  application_submitted: 5,
  interviewing: 5,
  hired: 5,
  not_selected: 5,
  closed: 5,
  declined: 2,
  withdrawn: 1,
  expired: 1,
}

export function referralProgress(status: ReferralStatus): ReferralProgress {
  const ended = status === 'declined' || status === 'withdrawn' || status === 'expired' ? status : null
  return { done: DONE[status] ?? 1, ended }
}
