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
