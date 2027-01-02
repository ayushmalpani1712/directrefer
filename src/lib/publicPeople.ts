import { supabase } from '@/lib/supabase'

export interface PublicPerson {
  id: string
  name: string
  slug: string | null
  place: string
  jobTitle: string
  company: string
  logoUrl: string | null
  openToFreshers: boolean
  workEmailVerified: boolean
  activeThisWeek: boolean
}

type Row = Record<string, unknown>

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

export function mapPublicPerson(row: Row): PublicPerson {
  return {
    id: text(row.user_id),
    name: text(row.full_name),
    slug: text(row.slug) || null,
    place: [text(row.city), text(row.state)].filter(Boolean).join(', '),
    jobTitle: text(row.job_title),
    company: text(row.company_name),
    logoUrl: text(row.company_logo_url) || null,
    openToFreshers: row.open_to_freshers === true,
    workEmailVerified: row.work_email_verified === true,
    activeThisWeek: row.active_this_week === true,
  }
}

export function sortPublicPeople(people: PublicPerson[]): PublicPerson[] {
  return [...people].sort((a, b) => Number(b.activeThisWeek) - Number(a.activeThisWeek) || a.company.localeCompare(b.company) || a.name.localeCompare(b.name))
}

export function searchPublicPeople(people: PublicPerson[], query: string): { matches: PublicPerson[]; exact: boolean } {
  const q = query.trim().toLowerCase()
  if (!q) return { matches: people, exact: true }
  const byCompany = people.filter((p) => p.company.toLowerCase().includes(q))
  if (byCompany.length > 0) return { matches: byCompany, exact: true }
  const other = people.filter((p) => `${p.jobTitle} ${p.name} ${p.place}`.toLowerCase().includes(q))
  return { matches: other, exact: false }
}

export interface PublicDetail { bio: string; skills: string[]; years: number | null }

export function mapPublicDetail(row: Row): PublicDetail {
  const years = typeof row.years_experience === 'number' && row.years_experience > 0 ? row.years_experience : null
  const skills = Array.isArray(row.skills) ? row.skills.map(text).filter(Boolean).slice(0, 12) : []
  return { bio: text(row.bio).slice(0, 600), skills, years }
}

export function hasDetail(d: PublicDetail | undefined): boolean {
  return Boolean(d && (d.bio || d.skills.length > 0 || d.years !== null))
}

export async function fetchPublicDetails(ids: string[]): Promise<Record<string, PublicDetail>> {
  if (ids.length === 0) return {}
  try {
    const { data, error } = await supabase.from('professional_public_profiles').select('user_id, bio, skills, years_experience').in('user_id', ids) as { data: Row[] | null; error: unknown }
    if (error || !data) return {}
    return Object.fromEntries(data.map((r) => [text(r.user_id), mapPublicDetail(r)]))
  } catch {
    return {}
  }
}

export async function fetchPublicPeople(): Promise<PublicPerson[] | null> {
  try {
    const { data, error } = await supabase.from('public_referrer_list').select('*').limit(300) as { data: Row[] | null; error: unknown }
    if (error || !data) return null
    return sortPublicPeople(data.map(mapPublicPerson).filter((p) => p.id && p.name && p.company && p.jobTitle))
  } catch {
    return null
  }
}
