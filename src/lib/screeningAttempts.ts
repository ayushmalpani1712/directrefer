export interface ScreeningAttemptRow {
  id: string
  score: number | string | null
  max_score?: number | string | null
  passed: boolean | null
  created_at: string
  reviewed_at?: string | null
}

export interface ScreeningSubmission<T extends ScreeningAttemptRow = ScreeningAttemptRow> {
  id: string
  score: number | null
  passed: boolean
  reviewed: boolean
  created_at: string
  attempt_number: number
  rows: T[]
}

const SAME_SUBMISSION_GAP_MS = 10 * 60 * 1000

function toScore(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

export function groupScreeningAttempts<T extends ScreeningAttemptRow>(rows: T[]): ScreeningSubmission<T>[] {
  const sorted = [...rows].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  const groups: T[][] = []
  for (const r of sorted) {
    const current = groups[groups.length - 1]
    const previous = current?.[current.length - 1]
    if (previous && new Date(previous.created_at).getTime() - new Date(r.created_at).getTime() <= SAME_SUBMISSION_GAP_MS) {
      current.push(r)
    } else {
      groups.push([r])
    }
  }
  return groups.map((g, idx) => {
    const scores = g.map(r => toScore(r.score)).filter((s): s is number => s !== null)
    const reviewed = g.every(r => r.passed === true || toScore(r.score) !== null || !!r.reviewed_at)
    const passed = reviewed && g.every(r => r.passed === true)
    return {
      id: g[0].id,
      score: reviewed && scores.length > 0 ? Math.round(scores.reduce((sum, n) => sum + n, 0) / scores.length) : null,
      passed,
      reviewed,
      created_at: g[0].created_at,
      attempt_number: groups.length - idx,
      rows: g,
    }
  })
}

export function bestSubmissionScore(submissions: ScreeningSubmission[]): number | null {
  const scores = submissions.map(s => s.score).filter((s): s is number => s !== null)
  return scores.length > 0 ? Math.max(...scores) : null
}
