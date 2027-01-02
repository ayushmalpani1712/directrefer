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

export async function fetchPublicPeople(): Promise<PublicPerson[] | null> {
  try {
    const { data, error } = await supabase.from('public_referrer_list').select('*').limit(300) as { data: Row[] | null; error: unknown }
    if (error || !data) return null
    return sortPublicPeople(data.map(mapPublicPerson).filter((p) => p.id && p.name && p.company && p.jobTitle))
  } catch {
    return null
  }
}
