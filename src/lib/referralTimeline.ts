import type { TimelineStep } from '@/components/ds/Timeline'
import type { ReferralStatus } from '@/data/constants'
import type { ReferralActor } from './referralFlow'
import { statusLabel } from './statusLabels'
import { referralNextStep, type NextStepContext } from './referralNextStep'

const HAPPY: ReferralStatus[] = ['requested', 'under_review', 'accepted', 'referral_submitted', 'application_submitted', 'closed']
const FAILED: ReferralStatus[] = ['declined', 'withdrawn', 'expired']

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

  if (FAILED.includes(status)) {
    const before = HAPPY.filter((s) => s === 'requested' || (s !== 'closed' && reached.has(s)))
    return [
      ...before.map((s) => ({ key: s, label: statusLabel(s), state: 'done' as const, at: at.get(s) })),
      { key: status, label: statusLabel(status), state: 'failed', at: at.get(status), detail },
    ]
  }

  const after = status === 'interviewing' || status === 'hired' || status === 'not_selected'
  const idx = HAPPY.indexOf(after ? 'application_submitted' : status)
  return HAPPY.filter((s) => s !== 'under_review' || status === 'under_review' || reached.has(s)).map((s) => {
    const i = HAPPY.indexOf(s)
    const state = status === 'closed' || status === 'hired' || status === 'not_selected' || i < idx ? 'done' : i === idx ? 'current' : 'upcoming'
    return { key: s, label: statusLabel(s), state, at: state === 'upcoming' ? undefined : at.get(s), detail: state === 'current' ? detail : undefined }
  })
}
