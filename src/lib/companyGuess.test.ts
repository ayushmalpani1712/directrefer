import { describe, it, expect } from 'vitest'
import { suggestCompanyFromEmail, type CompanyLike } from '@/lib/companyGuess'

const COMPANIES: CompanyLike[] = [
  { id: '1', name: 'Acme Corp', website: 'https://www.acme.com' },
  { id: '2', name: 'TechNova Solutions', website: 'technova.io' },
  { id: '3', name: 'Fabrikam', website: null },
]

describe('suggestCompanyFromEmail', () => {
  it('returns null for free email providers', () => {
    expect(suggestCompanyFromEmail('person@gmail.com', COMPANIES)).toBeNull()
    expect(suggestCompanyFromEmail('person@yahoo.co.uk', COMPANIES)).toBeNull()
    expect(suggestCompanyFromEmail('person@hotmail.com', COMPANIES)).toBeNull()
  })

  it('returns null for missing email', () => {
    expect(suggestCompanyFromEmail(null, COMPANIES)).toBeNull()
    expect(suggestCompanyFromEmail(undefined, COMPANIES)).toBeNull()
  })

  it('matches a work domain against the company website (exact-domain)', () => {
    const s = suggestCompanyFromEmail('priya@acme.com', COMPANIES)
    expect(s).toEqual({ name: 'Acme Corp', matchType: 'exact-domain', selfDeclared: false })
  })

  it('matches a work domain against a website without protocol', () => {
    const s = suggestCompanyFromEmail('john@technova.io', COMPANIES)
    expect(s).toEqual({ name: 'TechNova Solutions', matchType: 'exact-domain', selfDeclared: false })
  })

  it('falls back to domain-token matching (domain-contains)', () => {
    const s = suggestCompanyFromEmail('x@technova.io', [
      { id: '9', name: 'Technova Industries', website: null },
    ])
    expect(s).toEqual({ name: 'Technova Industries', matchType: 'domain-contains', selfDeclared: false })
  })

  it('derives a self-declared name when nothing matches', () => {
    const s = suggestCompanyFromEmail('x@brightlabs.com', COMPANIES)
    expect(s).toEqual({ name: 'Brightlabs', matchType: 'name-from-domain', selfDeclared: true })
  })

  it('ignores free-provider lookalike domains', () => {
    expect(suggestCompanyFromEmail('x@gmail.com', COMPANIES)).toBeNull()
  })
})
