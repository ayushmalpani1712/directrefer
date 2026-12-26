import { supabase } from '@/lib/supabase'

export function demandCompanyName(search: string): string | null {
  const name = search.replace(/\s+/g, ' ').trim()
  if (name.length < 2 || name.length > 80) return null
  if (!/\p{L}/u.test(name)) return null
  if (/(https?:\/\/|www\.|@)/i.test(name)) return null
  return name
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

export async function fetchCompanyDemand(): Promise<CompanyDemandRow[] | null> {
  const { data, error } = await supabase.rpc('admin_company_demand')
  if (error || !Array.isArray(data)) return null
  return data as CompanyDemandRow[]
}
