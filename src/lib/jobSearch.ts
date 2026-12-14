export interface JobSearchable {
  id: string
  title: string
  location: string
  type: string
  stage: string
  postedDaysAgo: number
  expires_at?: string | null
  recruiterId?: string
}

export interface JobFilters {
  q: string
  type: string
  saved: boolean
  sort: string
}

export const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship']
export const JOB_SORTS = [
  { key: 'newest', label: 'Newest' },
  { key: 'closing', label: 'Closing soon' },
] as const

export function searchJobs<T extends JobSearchable>(
  list: T[],
  f: JobFilters,
  opts: { now?: number; companies?: Record<string, string>; saved?: Set<string> } = {},
): T[] {
  const now = opts.now ?? Date.now()
  const needle = f.q.trim().toLowerCase()
  const exp = (j: T) => (j.expires_at ? new Date(j.expires_at).getTime() : Number.POSITIVE_INFINITY)
  const out = list.filter((j) => {
    if (j.stage !== 'Active') return false
    if (exp(j) < now) return false
    if (needle) {
      const company = j.recruiterId ? opts.companies?.[j.recruiterId] ?? '' : ''
      if (![j.title, j.location, company].join(' ').toLowerCase().includes(needle)) return false
    }
    if (f.type !== 'all' && j.type.toLowerCase() !== f.type.toLowerCase()) return false
    if (f.saved && !opts.saved?.has(j.id)) return false
    return true
  })
  if (f.sort === 'closing') return out.sort((a, b) => exp(a) - exp(b) || a.postedDaysAgo - b.postedDaysAgo)
  return out.sort((a, b) => a.postedDaysAgo - b.postedDaysAgo)
}
