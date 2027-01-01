import { fromDb } from '@/lib/referralFlow'
import { statusLabel } from '@/lib/statusLabels'
import type { ReferralStatus } from '@/data/constants'

export interface CountedUser {
  id: string
  role: string | null
  email?: string | null
  is_demo?: boolean | null
  deleted_at?: string | null
}

export function isTestEmail(email: string | null | undefined): boolean {
  return /(e2e|@example\.|mailinator|\.test$)/i.test((email ?? '').trim())
}

export function isRealUser(u: CountedUser): boolean {
  return !u.is_demo && !u.deleted_at && u.role !== 'admin' && !isTestEmail(u.email)
}

export function weekStartMonday(date: Date): Date {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return start
}

const ACCEPTED = new Set(['accepted', 'referral_submitted', 'application_submitted'])

export function isAcceptedStatus(status: string | null | undefined): boolean {
  return ACCEPTED.has(status ?? '')
}

const STATUS_ORDER: ReferralStatus[] = ['requested', 'under_review', 'accepted', 'referral_submitted', 'application_submitted', 'interviewing', 'hired', 'not_selected', 'closed', 'declined', 'withdrawn', 'expired']

export function statusBreakdown(refs: { status: string | null; pipeline_stage?: string | null }[]): { status: string; count: number }[] {
  const counts = new Map<ReferralStatus, number>()
  for (const r of refs) {
    const key = fromDb(r.status ?? 'pending', r.pipeline_stage)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return STATUS_ORDER.filter((s) => counts.has(s)).map((s) => ({ status: statusLabel(s), count: counts.get(s) ?? 0 }))
}
