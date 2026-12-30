import type { ReferralStatus } from '@/data/constants'

export type Stage = 'requested' | 'connected' | 'referred' | 'applied' | 'closed'
export type PipelineFilter = 'active' | 'shortlisted' | Stage

export const STAGES: { key: Stage; label: string }[] = [
  { key: 'requested', label: 'Requested' },
  { key: 'connected', label: 'Connected' },
  { key: 'referred', label: 'Referred' },
  { key: 'applied', label: 'Applied' },
  { key: 'closed', label: 'Closed' },
]

export function stageOf(status: ReferralStatus, appliedAt?: string | null, blocked = false): Stage {
  if (blocked) return 'closed'
  switch (status) {
    case 'requested':
    case 'under_review': return 'requested'
    case 'accepted': return 'connected'
    case 'referral_submitted': return 'referred'
    case 'application_submitted': return appliedAt ? 'applied' : 'referred'
    case 'interviewing':
    case 'hired':
    case 'not_selected':
    case 'closed': return 'applied'
    default: return 'closed'
  }
}

export function activityText(updatedAt: string | undefined, createdAt: string | undefined, now: number = Date.now()): string {
  const iso = updatedAt || createdAt
  if (!iso) return ''
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const days = Math.floor((now - then) / 86_400_000)
  if (days <= 0) return 'active today'
  if (days === 1) return 'active yesterday'
  if (days < 30) return `active ${days} days ago`
  return `active ${new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
}
