import { supabase } from '@/lib/supabase'

export interface CompanySuggestion {
  name: string
  domain: string
}

const DOMAIN = /^(?=.{4,100}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/
const PERSONAL_MAIL = new Set(['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.in', 'yahoo.co.in', 'ymail.com', 'rocketmail.com', 'outlook.com', 'outlook.in', 'hotmail.com', 'live.com', 'live.in', 'msn.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com', 'pm.me', 'zoho.com', 'zohomail.in', 'rediffmail.com', 'mail.com', 'gmx.com', 'yandex.com', 'tutanota.com', 'hey.com', 'fastmail.com'])

export function domainFromInput(input: string | null | undefined): string | null {
  let value = (input ?? '').trim().toLowerCase()
  if (!value || value.length > 300) return null
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/^[^@/]*@/, '')
  value = value.split(/[/?#:]/)[0].replace(/^www\./, '').replace(/\.$/, '')
  return DOMAIN.test(value) ? value : null
}

export function domainFromEmail(email: string | null | undefined): string | null {
  const at = (email ?? '').lastIndexOf('@')
  if (at < 1) return null
  const domain = domainFromInput((email ?? '').slice(at + 1))
  if (!domain || PERSONAL_MAIL.has(domain) || /\.(edu|ac\.[a-z]{2}|edu\.[a-z]{2})$/.test(domain)) return null
  return domain
}

export function logoUrlForDomain(domain: string | null | undefined): string | null {
  const clean = domainFromInput(domain)
  return clean ? `/api/company?logo=${clean}` : null
}

export function companyMonogram(name: string): string {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  return (words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0]).toUpperCase()
}

export async function suggestCompanies(query: string, signal?: AbortSignal): Promise<CompanySuggestion[]> {
  const q = query.replace(/\s+/g, ' ').trim()
  if (q.length < 2) return []
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return []
    const res = await fetch(`/api/company?q=${encodeURIComponent(q.slice(0, 60))}`, { signal, headers: { Authorization: `Bearer ${session.access_token}` } })
    if (!res.ok) return []
    const body = await res.json() as { companies?: unknown }
    if (!Array.isArray(body.companies)) return []
    return body.companies.flatMap((c) => {
      const row = c as Partial<CompanySuggestion>
      const domain = domainFromInput(row.domain)
      return typeof row.name === 'string' && row.name && domain ? [{ name: row.name, domain }] : []
    })
  } catch {
    return []
  }
}
