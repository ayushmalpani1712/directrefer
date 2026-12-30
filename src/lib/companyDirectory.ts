import type { Professional } from '@/data/constants'

type DirectoryInput = Pick<Professional, 'id' | 'company' | 'industry' | 'location' | 'verified' | 'openForReferrals' | 'referralsCompleted' | 'openPositions'> & Partial<Pick<Professional, 'openToFreshers' | 'companyLogoUrl'>>

export interface CompanyEntry {
  name: string
  filterValue: string
  industry: string
  professionals: number
  verified: number
  referralsCompleted: number
  roles: string[]
  locations: string[]
  freshers: number
  logoUrl: string | null
}

export interface UncoveredCompany {
  name: string
  industry: string
}

const distinct = (values: string[]) => {
  const seen = new Set<string>()
  const out: string[] = []
  for (const v of values) {
    const t = v?.trim()
    if (t && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); out.push(t) }
  }
  return out
}

const mostCommon = (values: string[]) => {
  const counts = new Map<string, number>()
  for (const v of values) { const t = v?.trim(); if (t) counts.set(t, (counts.get(t) ?? 0) + 1) }
  let best = ''
  let n = 0
  for (const [k, c] of counts) if (c > n) { best = k; n = c }
  return best
}

export function buildCompanyDirectory(pros: DirectoryInput[]): CompanyEntry[] {
  const groups = new Map<string, DirectoryInput[]>()
  for (const p of pros) {
    const name = p.company?.trim()
    if (!p.openForReferrals || !name) continue
    const list = groups.get(name) ?? []
    list.push(p)
    groups.set(name, list)
  }
  return [...groups.entries()]
    .map(([name, list]) => ({
      name,
      filterValue: list[0].company,
      industry: mostCommon(list.map((p) => p.industry)),
      professionals: list.length,
      verified: list.filter((p) => p.verified).length,
      referralsCompleted: list.reduce((sum, p) => sum + (p.referralsCompleted || 0), 0),
      roles: distinct(list.flatMap((p) => p.openPositions ?? [])),
      locations: distinct(list.map((p) => p.location)),
      freshers: list.filter((p) => p.openToFreshers === true).length,
      logoUrl: list.find((p) => p.companyLogoUrl)?.companyLogoUrl ?? null,
    }))
    .sort((a, b) => b.professionals - a.professionals || a.name.localeCompare(b.name))
}

export function filterCompanies(list: CompanyEntry[], f: { q: string; verifiedOnly: boolean }): CompanyEntry[] {
  const needle = f.q.trim().toLowerCase()
  return list.filter((c) => {
    if (f.verifiedOnly && c.verified === 0) return false
    if (!needle) return true
    return [c.name, c.industry, ...c.roles, ...c.locations].join(' ').toLowerCase().includes(needle)
  })
}

const companyKey = (s: string) => s.toLowerCase().replace(/\bindia\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()

export function uncoveredCompanies(known: { name: string; industry: string }[], covered: CompanyEntry[], q: string = ''): UncoveredCompany[] {
  const have = new Set(covered.map((c) => companyKey(c.name)))
  const needle = q.trim().toLowerCase()
  const seen = new Set<string>()
  const out: UncoveredCompany[] = []
  for (const k of known) {
    const name = k.name.replace(/\s+India$/i, '').trim()
    const key = companyKey(name)
    if (!key || have.has(key) || seen.has(key)) continue
    if (needle && !`${name} ${k.industry}`.toLowerCase().includes(needle)) continue
    seen.add(key)
    out.push({ name, industry: k.industry })
  }
  return out
}

export function companySearchHref(prefix: string, company: string): string {
  const params = new URLSearchParams(company.includes(',') ? { q: company } : { company })
  return `${prefix}/professionals?${params.toString()}`
}
