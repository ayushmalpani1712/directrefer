import { isTestAccount } from '@/lib/testAccounts'
export interface TalentSearchable {
  id: string
  name: string
  role: string
  location: string
  skills: string[]
  source: string
  exp: number
  profileRole: string
  matchScore: number
}

export interface TalentFilters {
  q: string
  source: string
  min: string
  sort: string
}

export const TALENT_SORTS = [
  { key: 'match', label: 'Best match' },
  { key: 'experience', label: 'Most experience' },
  { key: 'name', label: 'Name' },
] as const

export function searchTalent<T extends TalentSearchable>(list: T[], f: TalentFilters, viewerRole: string, showTestAccounts = false): T[] {
  const needle = f.q.trim().toLowerCase()
  const min = Number(f.min) || 0
  const seen = new Set<string>()
  const out = list.filter((c) => {
    if (seen.has(c.id)) return false
    seen.add(c.id)
    if (!showTestAccounts && isTestAccount(c.name)) return false
    if (viewerRole === 'professional' && c.profileRole !== 'job-seeker') return false
    if (needle && ![c.name, c.role, c.location, ...c.skills].join(' ').toLowerCase().includes(needle)) return false
    if (f.source !== 'all' && c.source !== f.source) return false
    if (c.matchScore < min) return false
    return true
  })
  if (f.sort === 'experience') return out.sort((a, b) => b.exp - a.exp)
  if (f.sort === 'name') return out.sort((a, b) => a.name.localeCompare(b.name))
  return out.sort((a, b) => b.matchScore - a.matchScore)
}
