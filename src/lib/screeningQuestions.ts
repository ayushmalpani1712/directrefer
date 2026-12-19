export interface ScreeningQuestionRow {
  id: string
  name: string
  description: string | null
  category: string | null
  weight: number
  job_id: string | null
  created_at: string
}

const CATEGORY_LABELS: Record<string, string> = {
  min_experience_years: 'Minimum experience',
  required_skills: 'Required skills',
  min_education: 'Minimum education',
}

export function screeningCategoryLabel(category: string | null | undefined): string {
  const raw = (category ?? '').trim()
  if (!raw) return ''
  const known = CATEGORY_LABELS[raw.toLowerCase()]
  if (known) return known
  const words = raw.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function pickScreeningQuestions<T extends ScreeningQuestionRow>(rows: T[], jobId: string): T[] {
  const forJob = rows.filter(r => r.job_id === jobId)
  const pool = forJob.length > 0 ? forJob : rows.filter(r => r.job_id === null)
  const newest = new Map<string, T>()
  for (const r of pool) {
    const key = `${(r.category ?? '').trim().toLowerCase()}|${r.name.trim().toLowerCase()}`
    const kept = newest.get(key)
    if (!kept || r.created_at > kept.created_at) newest.set(key, r)
  }
  return [...newest.values()]
}

export function missingTemplateCriteria<T extends { name: string; criterion_type: string }>(
  criteria: T[],
  existing: { name: string; criterion_type: string | null; job_id: string | null }[],
  jobId: string | null,
): T[] {
  const key = (name: string, type: string | null) => `${(type ?? '').trim().toLowerCase()}|${name.trim().toLowerCase()}`
  const saved = new Set(existing.filter(e => (e.job_id ?? null) === jobId).map(e => key(e.name, e.criterion_type)))
  return criteria.filter(c => !saved.has(key(c.name, c.criterion_type)))
}
