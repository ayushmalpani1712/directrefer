import { supabase } from '@/lib/supabase'

export const COMPANY_SIZES = ['1-10', '11-50', '51-200', '201-500', '500-1000', '1000+']

export interface CompanyFound {
  website: string
  name: string
  description: string
  size: string
  headquarters: string
  from_saved: boolean
  read_website: boolean
}

export type CompanyImportResult = { ok: true; data: CompanyFound } | { ok: false; message: string }

export type ImportKey = 'name' | 'description' | 'size' | 'website'

export interface ImportChoice {
  key: ImportKey
  label: string
  value: string
  current: string
  checked: boolean
}

const LABELS: Record<ImportKey, string> = { name: 'Company name', description: 'Company overview', size: 'Company size', website: 'Website' }

function same(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

function bareSite(value: string): string {
  return value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '')
}

export function importChoices(found: CompanyFound, current: Record<ImportKey, string>): ImportChoice[] {
  const values: Record<ImportKey, string> = {
    name: found.name.trim(),
    description: found.description.trim(),
    size: COMPANY_SIZES.includes(found.size) ? found.size : '',
    website: bareSite(current.website) === bareSite(found.website) ? '' : found.website,
  }
  return (Object.keys(values) as ImportKey[])
    .filter((key) => values[key] && !same(values[key], current[key] ?? ''))
    .map((key) => ({ key, label: LABELS[key], value: values[key], current: (current[key] ?? '').trim(), checked: !(current[key] ?? '').trim() }))
}

export async function requestCompanyImport(website: string, name: string): Promise<CompanyImportResult> {
  const fallback = 'Could not read the website. Try again or type the details in.'
  try {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) return { ok: false, message: 'Sign in again to import company details.' }
    const res = await fetch('/api/company-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ website, name }),
    })
    const json = await res.json().catch(() => null) as { data?: CompanyFound; error?: string | { message?: string }; message?: string } | null
    if (res.ok && json?.data && typeof json.data.website === 'string') return { ok: true, data: json.data }
    const message = typeof json?.error === 'string' ? json.error : json?.error?.message ?? json?.message
    return { ok: false, message: message && res.status < 500 ? message : fallback }
  } catch {
    return { ok: false, message: fallback }
  }
}
