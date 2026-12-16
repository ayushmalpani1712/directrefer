import { supabase } from '@/lib/supabase'

export interface ContactDetails {
  email: string | null
  mobile: string | null
  work_email: string | null
}

export async function fetchContactDetails(ids: string[]): Promise<Map<string, ContactDetails>> {
  const out = new Map<string, ContactDetails>()
  const unique = [...new Set(ids.filter(Boolean))]
  if (unique.length === 0) return out
  const { data, error } = await supabase.rpc('get_contact_details', { p_ids: unique })
  if (error || !Array.isArray(data)) return out
  for (const row of data as Array<ContactDetails & { id: string }>) {
    out.set(row.id, { email: row.email ?? null, mobile: row.mobile ?? null, work_email: row.work_email ?? null })
  }
  return out
}

export interface MyPrivateProfile {
  account: Record<string, unknown> | null
  job_seeker_profile: Record<string, unknown> | null
}

export async function fetchMyPrivateProfile(): Promise<MyPrivateProfile | null> {
  const { data, error } = await supabase.rpc('my_private_profile')
  if (error || !data || typeof data !== 'object') return null
  const d = data as Partial<MyPrivateProfile>
  return { account: d.account ?? null, job_seeker_profile: d.job_seeker_profile ?? null }
}

export async function findCompanyUserByEmail(companyId: string, email: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('company_find_user_by_email', { p_company: companyId, p_email: email })
  if (error) throw error
  return typeof data === 'string' ? data : null
}
