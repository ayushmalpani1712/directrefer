import type { ReferralStatus } from '@/data/constants'
import type { ReferralActor } from './referralFlow'

export interface NextStepContext {
  name?: string
  company?: string
}

type Copy = (name: string, company: string) => string

const REQUESTER: Partial<Record<ReferralStatus, Copy>> = {
  requested: (n) => `Waiting for ${n} to review.`,
  under_review: (n) => `${n} is reviewing your profile.`,
  accepted: (n) => `${cap(n)} will submit your referral. You’ll get a notification.`,
  referral_submitted: (n) => `${cap(n)} says your referral is submitted. Confirm it when the company contacts you.`,
  application_submitted: () => 'You confirmed the referral. Tell us when interviews start.',
  interviewing: () => 'Add the result when you have it.',
  hired: () => 'You got an offer.',
  not_selected: () => 'Not selected this time.',
  declined: (_, c) => `Try another professional at ${c}.`,
  withdrawn: (_, c) => `Try another professional at ${c}.`,
  expired: (_, c) => `No reply in 14 days. Try another professional at ${c}.`,
}

const PROFESSIONAL: Partial<Record<ReferralStatus, Copy>> = {
  requested: (n) => `Review ${n}’s request and accept or decline.`,
  under_review: (n) => `Decide whether to refer ${n}.`,
  accepted: (n, c) => `Submit ${n}’s referral at ${c}, then mark it submitted.`,
  referral_submitted: (n) => `Waiting for ${n} to confirm the referral reached them.`,
  application_submitted: (n) => `${cap(n)} confirmed your referral. Nothing more to do.`,
  interviewing: (n) => `${cap(n)} is interviewing. Nothing for you to do.`,
  hired: (n) => `${cap(n)} got an offer.`,
  not_selected: (n) => `${cap(n)} was not selected.`,
  expired: () => 'This request expired without a reply.',
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function referralNextStep(status: ReferralStatus, actor: ReferralActor, ctx: NextStepContext = {}): string | null {
  const copy = (actor === 'requester' ? REQUESTER : PROFESSIONAL)[status]
  if (!copy) return null
  const name = ctx.name?.trim() || (actor === 'requester' ? 'the professional' : 'the candidate')
  const company = ctx.company?.trim() || (actor === 'requester' ? 'the company' : 'your company')
  return copy(name, company)
}
