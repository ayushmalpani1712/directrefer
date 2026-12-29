import { activeRank } from '@/lib/lastActive'

export type ProSort = 'best_match' | 'recommended' | 'top_rated' | 'fastest' | 'most_referrals' | 'recent'

export const PRO_SORTS: { key: ProSort; label: string }[] = [
  { key: 'best_match', label: 'Best match' },
  { key: 'recommended', label: 'Most responsive' },
  { key: 'fastest', label: 'Fastest reply' },
  { key: 'most_referrals', label: 'Most referrals' },
  { key: 'top_rated', label: 'Top rated' },
  { key: 'recent', label: 'Recently joined' },
]

export interface ProSearchable {
  id: string
  name: string
  designation: string
  company: string
  location: string
  skills: string[]
  responseRate: number | null
  successRate: number | null
  rating: number | null
  reviews: number
  avgReplyHours: number | null
  referralsCompleted: number
  joinedDaysAgo: number
  lastActiveDays?: number | null
}

export interface ProFilters {
  q: string
  company: string[]
  skill: string[]
  location: string[]
  sort: string
}

export function searchProfessionals<T extends ProSearchable>(list: T[], f: ProFilters, matchScores?: Map<string, number>): T[] {
  const needle = f.q.trim().toLowerCase()
  const out = list.filter((p) => {
    if (needle && ![p.name, p.designation, p.company, p.location, ...p.skills].join(' ').toLowerCase().includes(needle)) return false
    if (f.company.length && !f.company.includes(p.company)) return false
    if (f.skill.length && !f.skill.some((s) => p.skills.includes(s))) return false
    if (f.location.length && !f.location.includes(p.location)) return false
    return true
  })
  const score = (p: T) => matchScores?.get(p.id) ?? 0
  const complete = (p: T) => (p.company.trim() && p.designation.trim() ? 1 : 0)
  const reply = (p: T) => (p.avgReplyHours !== null ? p.avgReplyHours : Number.POSITIVE_INFINITY)
  const by: Record<ProSort, (a: T, b: T) => number> = {
    best_match: (a, b) => score(b) - score(a) || activeRank(b.lastActiveDays) - activeRank(a.lastActiveDays) || complete(b) - complete(a),
    recommended: (a, b) => (b.responseRate ?? 0) * (b.successRate ?? 0) - (a.responseRate ?? 0) * (a.successRate ?? 0),
    top_rated: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.reviews - a.reviews,
    fastest: (a, b) => reply(a) - reply(b),
    most_referrals: (a, b) => b.referralsCompleted - a.referralsCompleted,
    recent: (a, b) => a.joinedDaysAgo - b.joinedDaysAgo,
  }
  return out.sort(by[(f.sort as ProSort) in by ? (f.sort as ProSort) : 'best_match'])
}
