import { supabase } from '@/lib/supabase'
import { COMPANIES } from '@/data/referral-seo'

export function demandCompanyName(search: string): string | null {
  const name = search.replace(/\s+/g, ' ').trim()
  if (name.length < 2 || name.length > 80) return null
  if (!/\p{L}/u.test(name)) return null
  if (/(https?:\/\/|www\.|@)/i.test(name)) return null
  return name
}

const COMPANY_ENDING = /\b(technologies|technology|tech|labs|solutions|systems|software|softwares|pvt|private|ltd|limited|inc|llp|llc|corp|corporation|bank|consulting|consultancy|services|group|motors|industries|ventures|global|networks|pharma|pharmaceuticals|financial|finance|capital|insurance|infotech|enterprises)\.?$/i

const bare = (s: string) => s.toLowerCase().replace(/\bindia\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()

export function companyFromSearch(search: string, otherCompanies: string[] = []): string | null {
  const name = demandCompanyName(search)
  if (!name) return null
  const key = bare(name)
  if (!key) return null
  const known = [...COMPANIES.map((c) => c.name.replace(/\s+India$/i, '')), ...otherCompanies]
  const match = known.find((k) => bare(k) === key)
  if (match) return match
  return name.split(' ').length >= 2 && COMPANY_ENDING.test(name) ? name : null
}

export type DemandResult = 'saved' | 'already' | 'limit' | 'error'

export async function requestCompanyReferrer(company: string): Promise<DemandResult> {
  const { data, error } = await supabase.rpc('request_company_referrer', { p_company: company })
  if (error) return error.code === 'P0001' ? 'limit' : 'error'
  return data === 'already' ? 'already' : 'saved'
}

export interface CompanyDemandRow {
  company_name: string
  people: number
  first_asked: string
  last_asked: string
}

export type CompanyDemandResult =
  | { status: 'ok'; rows: CompanyDemandRow[] }
  | { status: 'missing' }
  | { status: 'denied' }
  | { status: 'error' }

export async function fetchCompanyDemand(): Promise<CompanyDemandResult> {
  try {
    const { data, error } = await supabase.rpc('admin_company_demand')
    if (error) {
      if (error.code === 'PGRST202' || error.code === '42883') return { status: 'missing' }
      if (error.code === '42501') return { status: 'denied' }
      return { status: 'error' }
    }
    return Array.isArray(data) ? { status: 'ok', rows: data as CompanyDemandRow[] } : { status: 'error' }
  } catch {
    return { status: 'error' }
  }
}
