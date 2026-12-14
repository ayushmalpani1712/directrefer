import type { ReferralStatus } from '@/data/constants'
import type { ReferralActor } from './referralFlow'

const REQUESTER: Partial<Record<ReferralStatus, string>> = {
  requested: 'Waiting for the professional to review your request.',
  under_review: 'The professional is reviewing your profile.',
  accepted: 'Accepted. The professional will submit your referral next.',
  referral_submitted: 'Referral submitted. Apply on the company site, then mark it as applied.',
  application_submitted: 'You applied. Close this when you hear back.',
  declined: 'Not this time. Try another professional at the company.',
}

const PROFESSIONAL: Partial<Record<ReferralStatus, string>> = {
  requested: 'Review this request and accept or decline.',
  under_review: 'Decide whether to accept or decline.',
  accepted: 'Submit the referral in your company’s system, then mark it submitted.',
  referral_submitted: 'Done on your side. The candidate applies next.',
  application_submitted: 'The candidate applied.',
}

export function referralNextStep(status: ReferralStatus, actor: ReferralActor): string | null {
  return (actor === 'requester' ? REQUESTER : PROFESSIONAL)[status] ?? null
}
