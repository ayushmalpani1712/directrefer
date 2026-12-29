import { PIPELINE_STAGES } from '@/data/constants'

export interface ReferralRow {
  status: string | null
  pipeline_stage: string | null
}

const ACCEPTED = new Set(['accepted', 'referral_submitted', 'application_submitted', 'interviewing', 'hired', 'not_selected'])
const WAITING = new Set(['requested', 'under_review'])

export function studentReferralStats(rows: ReferralRow[]) {
  const total = rows.length
  const accepted = rows.filter((r) => ACCEPTED.has(r.status ?? '')).length
  const waiting = rows.filter((r) => WAITING.has(r.status ?? '')).length
  const declined = rows.filter((r) => r.status === 'declined').length
  const inReview = rows.filter((r) => r.status === 'under_review' || r.pipeline_stage === 'under_review').length
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0)
  const stageCounts = new Map<string, number>()
  for (const r of rows) {
    const stage = r.pipeline_stage || 'requested'
    stageCounts.set(stage, (stageCounts.get(stage) ?? 0) + 1)
  }
  return {
    total,
    accepted,
    waiting,
    declined,
    inReview,
    acceptRate: pct(accepted),
    reviewRate: pct(inReview),
    pipeline: PIPELINE_STAGES.map((s) => ({ key: s.key, name: s.label, count: stageCounts.get(s.key) ?? 0 })),
  }
}
