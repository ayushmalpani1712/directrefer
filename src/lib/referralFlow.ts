import type { ReferralStatus, PipelineStage } from '@/data/constants'
import { statusLabel } from '@/lib/statusLabels'

export type ReferralAction = 'review' | 'accept' | 'decline' | 'submit' | 'mark_applied' | 'interview' | 'hired' | 'not_selected' | 'close' | 'cancel'
export type ReferralActor = 'requester' | 'professional'

export interface FlowState {
  status: ReferralStatus
  pipelineStage: PipelineStage
  progress: number
}

interface Rule {
  actor: ReferralActor
  from: ReferralStatus[]
  to: FlowState
}

const RULES: Record<ReferralAction, Rule> = {
  review: { actor: 'professional', from: ['requested'], to: { status: 'under_review', pipelineStage: 'under_review', progress: 35 } },
  accept: { actor: 'professional', from: ['requested', 'under_review'], to: { status: 'accepted', pipelineStage: 'accepted', progress: 75 } },
  decline: { actor: 'professional', from: ['requested', 'under_review'], to: { status: 'declined', pipelineStage: 'closed', progress: 0 } },
  submit: { actor: 'professional', from: ['accepted'], to: { status: 'referral_submitted', pipelineStage: 'referral_submitted', progress: 85 } },
  cancel: { actor: 'requester', from: ['requested', 'under_review'], to: { status: 'withdrawn', pipelineStage: 'withdrawn', progress: 0 } },
  mark_applied: { actor: 'requester', from: ['referral_submitted'], to: { status: 'application_submitted', pipelineStage: 'application_submitted', progress: 95 } },
  interview: { actor: 'requester', from: ['application_submitted'], to: { status: 'interviewing', pipelineStage: 'interviewing', progress: 97 } },
  hired: { actor: 'requester', from: ['application_submitted', 'interviewing'], to: { status: 'hired', pipelineStage: 'hired', progress: 100 } },
  not_selected: { actor: 'requester', from: ['application_submitted', 'interviewing'], to: { status: 'not_selected', pipelineStage: 'not_selected', progress: 100 } },
  close: { actor: 'requester', from: ['application_submitted', 'interviewing'], to: { status: 'closed', pipelineStage: 'closed', progress: 100 } },
}

export const REFERRAL_STEPS: { status: ReferralStatus; label: string }[] = [
  { status: 'requested', label: statusLabel('requested') },
  { status: 'under_review', label: statusLabel('under_review') },
  { status: 'accepted', label: statusLabel('accepted') },
  { status: 'referral_submitted', label: statusLabel('referral_submitted') },
  { status: 'application_submitted', label: statusLabel('application_submitted') },
  { status: 'closed', label: statusLabel('closed') },
]

export function nextState(current: ReferralStatus, action: ReferralAction, actor: ReferralActor): FlowState | null {
  const rule = RULES[action]
  if (rule.actor !== actor || !rule.from.includes(current)) return null
  return { ...rule.to }
}

export function canTransition(from: ReferralStatus, to: ReferralStatus): boolean {
  return Object.values(RULES).some((rule) => rule.from.includes(from) && rule.to.status === to)
}

export function allowedActions(current: ReferralStatus, actor: ReferralActor): ReferralAction[] {
  return (Object.keys(RULES) as ReferralAction[]).filter((a) => nextState(current, a, actor) !== null)
}

export function fromDb(status: string, pipelineStage: string | null | undefined): ReferralStatus {
  switch (status) {
    case 'pending':
    case 'requested':
      return pipelineStage === 'under_review' ? 'under_review' : 'requested'
    case 'under_review':
      return 'under_review'
    case 'accepted':
      return 'accepted'
    case 'rejected':
    case 'declined':
      return 'declined'
    case 'expired':
      return pipelineStage === 'expired' ? 'expired' : 'withdrawn'
    case 'referral_submitted':
      return 'referral_submitted'
    case 'application_submitted':
      if (pipelineStage === 'interviewing') return 'interviewing'
      if (pipelineStage === 'hired') return 'hired'
      if (pipelineStage === 'not_selected') return 'not_selected'
      return pipelineStage === 'closed' ? 'closed' : 'application_submitted'
    case 'closed':
      return 'closed'
    case 'hired':
      return 'hired'
    default:
      return 'requested'
  }
}

const TO_DB: Record<ReferralStatus, string> = {
  requested: 'pending',
  under_review: 'pending',
  accepted: 'accepted',
  declined: 'rejected',
  withdrawn: 'expired',
  expired: 'expired',
  referral_submitted: 'referral_submitted',
  application_submitted: 'application_submitted',
  interviewing: 'application_submitted',
  hired: 'application_submitted',
  not_selected: 'application_submitted',
  closed: 'application_submitted',
}

export function toDb(status: ReferralStatus): string {
  return TO_DB[status]
}

export function dbFromStatuses(action: ReferralAction): string[] {
  return [...new Set(RULES[action].from.map(toDb))]
}

export function targetState(action: ReferralAction): FlowState {
  return { ...RULES[action].to }
}
