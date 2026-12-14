export interface AppRow {
  status: string
  submitted_at: string
}

const RANK: Record<string, number> = {
  submitted: 0,
  rejected: 0,
  withdrawn: 0,
  screening: 1,
  shortlisted: 1,
  interview: 2,
  offered: 3,
  accepted: 4,
}

const STAGES = ['Applied', 'Screened', 'Interview', 'Offer', 'Hired'] as const

export function pipelineCounts(rows: AppRow[]): { stage: (typeof STAGES)[number]; value: number }[] {
  const counts = STAGES.map(() => 0)
  for (const r of rows) {
    const rank = RANK[r.status] ?? 0
    for (let i = 0; i <= rank; i++) counts[i]++
  }
  return STAGES.map((stage, i) => ({ stage, value: counts[i] }))
}

export function weeklyApplications(rows: AppRow[], slots: Date[], label: (d: Date) => string) {
  const out = slots.map((s) => ({ label: label(s), applications: 0, hires: 0 }))
  if (slots.length === 0) return out
  const end = new Date(slots[slots.length - 1].getTime() + 7 * 86400000)
  for (const r of rows) {
    const d = new Date(r.submitted_at)
    if (d < slots[0] || d >= end) continue
    let idx = slots.length - 1
    while (idx > 0 && d < slots[idx]) idx--
    out[idx].applications++
    if (r.status === 'accepted') out[idx].hires++
  }
  return out
}
