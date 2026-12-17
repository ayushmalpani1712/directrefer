import type { CompanyData } from '../data/referral-seo'

export interface CompanyStats {
  open: number
  roles: { id: string; title: string; location: string | null }[]
}

export interface PublicProRow {
  user_id: string
  company_name: string | null
  open_for_referrals: boolean | null
}

export interface PublicUserRow {
  id: string
  verified: boolean | null
  professional_verified: boolean | null
  work_email_verified: boolean | null
}

export interface PublicJobRow {
  id: string
  title: string | null
  department: string | null
  location: string | null
  type?: string | null
  description?: string | null
  posted_at?: string | null
}

export const NO_STATS: CompanyStats = { open: 0, roles: [] }

function key(name: string | null | undefined): string {
  return (name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\b(india|pvt|private|ltd|limited|inc|llp)\b/g, ' ')
    .replace(/\s+/g, '')
}

export function isSameCompany(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = key(a)
  return x.length > 1 && x === key(b)
}

export function companyStats(company: CompanyData, pros: PublicProRow[], users: PublicUserRow[], jobs: PublicJobRow[]): CompanyStats {
  const verified = new Set(users.filter((u) => u.verified || u.professional_verified || u.work_email_verified).map((u) => u.id))
  return {
    open: pros.filter((p) => p.open_for_referrals && verified.has(p.user_id) && isSameCompany(p.company_name, company.name)).length,
    roles: jobs.filter((j) => j.title && isSameCompany(j.department, company.name)).map((j) => ({ id: j.id, title: j.title as string, location: j.location })),
  }
}

export function hasCompanyData(stats: CompanyStats): boolean {
  return stats.open > 0 || stats.roles.length > 0
}

export function companyMeta(company: CompanyData, stats: CompanyStats = NO_STATS): { title: string; description: string; noindex: boolean } {
  const lead = `Ask a ${company.name} employee for a referral. ${company.industry}, ${company.headquarters}.`
  const tail = stats.open > 0
    ? ` ${stats.open} verified ${stats.open === 1 ? 'professional is' : 'professionals are'} open to requests.`
    : ' See what to include and how to send a short request.'
  return { title: `Get Referred at ${company.name}`, description: `${lead}${tail}`.slice(0, 160), noindex: !hasCompanyData(stats) }
}

interface SectorAdvice {
  match: RegExp
  fit: (name: string) => string
  evidence: (name: string) => string
}

const SECTORS: SectorAdvice[] = [
  {
    match: /fintech|payment/i,
    fit: (n) => `Payments and lending products handle money, so teams in this field care about correctness. If you are applying to ${n}, show work where a mistake would have been expensive and explain how you prevented it.`,
    evidence: (n) => `Good evidence for a ${n} request includes reconciliation jobs, fraud checks, uptime work, or a support process you made faster. One clear example with a result is enough.`,
  },
  {
    match: /finance/i,
    fit: (n) => `Technology and operations roles at financial firms such as ${n} reward careful work, clear writing and an understanding of controls. Mention regulated or audited work if you have done it.`,
    evidence: (n) => `For ${n}, name the business line you are applying to as well as the job title. Employees usually know their own division far better than the rest of the firm.`,
  },
  {
    match: /it services|consulting/i,
    fit: (n) => `Large services firms such as ${n} staff people on client projects, so the skill, the location and your notice period matter as much as the job title. Put all three in your request.`,
    evidence: (n) => `For ${n}, describe the size of the project, your part in it and the tools you used. If you are a fresher, say which intake or programme you are applying for.`,
  },
  {
    match: /e-commerce|food|retail|transport/i,
    fit: (n) => `Companies like ${n} run at high volume, with customers who notice every delay. Show that you can work with scale, whether that is traffic, orders, stock or people.`,
    evidence: (n) => `When you ask someone at ${n}, lead with a number from your own work, such as orders handled, response time or cost saved, and be ready to explain how you measured it.`,
  },
  {
    match: /telecom|media|music|networking|social/i,
    fit: (n) => `Products such as those from ${n} are used by very large audiences. Teams look for people who can balance quality, speed and the needs of many kinds of users.`,
    evidence: (n) => `For ${n}, point to something that real people used: an app, a campaign, a network or a community. Say how many people it reached and what you learned.`,
  },
  {
    match: /saas|software|cloud|crm|data|security|search|database|enterprise|collaboration/i,
    fit: (n) => `Teams that sell software to other businesses, such as ${n}, value people who understand the customer as well as the code. Show that you know who uses the product and why.`,
    evidence: (n) => `For ${n}, good evidence includes an integration you built, a migration you planned, a customer problem you solved or documentation that people rely on.`,
  },
]

const DEFAULT_SECTOR: Omit<SectorAdvice, 'match'> = {
  fit: (n) => `${n} hires for many kinds of roles, and teams work in different ways. Read the job post closely and choose the one opening that fits your experience best.`,
  evidence: (n) => `For ${n}, describe one project from start to finish: the problem, what you did and what changed. An employee can repeat that story to a recruiter.`,
}

export function companyAdvice(company: CompanyData): string[] {
  const sector = SECTORS.find((s) => s.match.test(company.industry)) ?? DEFAULT_SECTOR
  return [sector.fit(company.name), sector.evidence(company.name)]
}
