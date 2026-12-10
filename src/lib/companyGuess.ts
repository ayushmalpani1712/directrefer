import { isFreeEmailProvider, emailDomain } from '@/config/freeEmailProviders'

export interface CompanyLike {
  id: string
  name: string
  website?: string | null
}

export interface CompanySuggestion {
  name: string
  matchType: 'exact-domain' | 'domain-contains' | 'name-from-domain'
  selfDeclared: boolean
}

function hostFromWebsite(website: string | null | undefined): string | null {
  if (!website) return null
  const raw = website.trim().toLowerCase()
  if (!raw) return null
  const withProto = /^https?:\/\//.test(raw) ? raw : `https://${raw}`
  try {
    const url = new URL(withProto)
    return url.hostname.replace(/^www\./, '')
  } catch {
    const stripped = raw.replace(/^https?:\/\//, '').split('/')[0]
    return stripped.replace(/^www\./, '') || null
  }
}

export function suggestCompanyFromEmail(
  email: string | null | undefined,
  companies: readonly CompanyLike[],
): CompanySuggestion | null {
  if (!email || isFreeEmailProvider(email)) return null
  const domain = emailDomain(email)
  if (!domain) return null

  const localPart = email.slice(0, email.lastIndexOf('@')).toLowerCase()
  const domainRoot = domain.split('.')[0]

  for (const c of companies) {
    const host = hostFromWebsite(c.website)
    if (host && (host === domain || host.endsWith(`.${domain}`))) {
      return { name: c.name, matchType: 'exact-domain', selfDeclared: false }
    }
  }

  const tokens = Array.from(
    new Set(
      `${localPart} ${domainRoot}`
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3),
    ),
  )
  if (!tokens.length) return null

  for (const c of companies) {
    const name = c.name.toLowerCase()
    if (tokens.every((t) => name.includes(t))) {
      return { name: c.name, matchType: 'domain-contains', selfDeclared: false }
    }
  }

  if (domainRoot.length >= 3) {
    return {
      name: domainRoot.charAt(0).toUpperCase() + domainRoot.slice(1),
      matchType: 'name-from-domain',
      selfDeclared: true,
    }
  }
  return null
}
