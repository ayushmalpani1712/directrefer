import type { TimelineStep } from '@/components/ds/Timeline'
import type { ReferralStatus } from '@/data/constants'
import type { ReferralActor } from './referralFlow'
import { referralNextStep, type NextStepContext } from './referralNextStep'

const HAPPY: ReferralStatus[] = ['requested', 'under_review', 'accepted', 'referral_submitted', 'application_submitted', 'closed']
const FAILED: Partial<Record<ReferralStatus, string>> = { declined: 'Declined', withdrawn: 'Withdrawn' }
const LABEL: Partial<Record<ReferralStatus, string>> = {
  requested: 'Requested',
  under_review: 'Under review',
  accepted: 'Accepted',
  referral_submitted: 'Referral submitted',
  application_submitted: 'Applied',
  closed: 'Closed',
}

export interface TimelineInput {
  status: ReferralStatus
  createdAt?: string
  history?: { new_value: string; created_at: string }[]
  actor?: ReferralActor
  ctx?: NextStepContext
}

export function referralTimeline({ status, createdAt, history = [], actor, ctx }: TimelineInput): TimelineStep[] {
  const at = new Map<string, string>()
  for (const h of history) at.set(h.new_value, h.created_at)
  if (createdAt) at.set('requested', createdAt)
  const reached = new Set(history.map((h) => h.new_value))
  const detail = actor ? referralNextStep(status, actor, ctx) ?? undefined : undefined

  const failed = FAILED[status]
  if (failed) {
    const before = HAPPY.filter((s) => s === 'requested' || (s !== 'closed' && reached.has(s)))
    return [
      ...before.map((s) => ({ key: s, label: LABEL[s]!, state: 'done' as const, at: at.get(s) })),
      { key: status, label: failed, state: 'failed', at: at.get(status), detail },
    ]
  }

  const idx = HAPPY.indexOf(status)
  return HAPPY.filter((s) => s !== 'under_review' || status === 'under_review' || reached.has(s)).map((s) => {
    const i = HAPPY.indexOf(s)
    const state = status === 'closed' || i < idx ? 'done' : i === idx ? 'current' : 'upcoming'
    return { key: s, label: LABEL[s]!, state, at: state === 'upcoming' ? undefined : at.get(s), detail: state === 'current' ? detail : undefined }
  })
}
