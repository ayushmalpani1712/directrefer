import type { ReferralRequest, ReferralStatus } from '@/data/constants'

export const isWaitingStatus = (s: ReferralStatus) => s === 'requested' || s === 'under_review'
export const isAcceptedStatus = (s: ReferralStatus) => s === 'accepted'
export const isReferredStatus = (s: ReferralStatus) => s === 'referral_submitted' || s === 'application_submitted' || s === 'interviewing' || s === 'hired' || s === 'not_selected' || s === 'closed'

type Row = Pick<ReferralRequest, 'status' | 'requesterId' | 'professionalId'>

export function sentCounts(requests: Row[], userId: string | undefined) {
  const mine = userId ? requests.filter((r) => r.requesterId === userId) : []
  const count = (match: (s: ReferralStatus) => boolean) => mine.filter((r) => match(r.status)).length
  return { sent: mine.length, waiting: count(isWaitingStatus), accepted: count(isAcceptedStatus), referred: count(isReferredStatus) }
}

export function receivedCounts(requests: Row[], userId: string | undefined) {
  const inbox = userId ? requests.filter((r) => r.professionalId === userId) : []
  const count = (match: (s: ReferralStatus) => boolean) => inbox.filter((r) => match(r.status)).length
  return { received: inbox.length, waiting: count(isWaitingStatus), accepted: count(isAcceptedStatus), referred: count(isReferredStatus) }
}
