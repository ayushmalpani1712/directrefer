import { describe, it, expect } from 'vitest'
import { buildCompanyDirectory, filterCompanies, companySearchHref } from './companyDirectory'

type P = Parameters<typeof buildCompanyDirectory>[0][number]
const pro = (o: Partial<P>): P => ({ id: Math.random().toString(36), company: 'Acme', industry: '', location: '', verified: false, openForReferrals: true, referralsCompleted: 0, openPositions: [], ...o } as P)

describe('buildCompanyDirectory', () => {
  it('groups professionals who are open to referrals by company', () => {
    const dir = buildCompanyDirectory([
      pro({ company: 'Zeta', verified: true, referralsCompleted: 2 }),
      pro({ company: 'Zeta', referralsCompleted: 1 }),
      pro({ company: 'Beta' }),
    ])
    expect(dir.map((c) => c.name)).toEqual(['Zeta', 'Beta'])
    expect(dir[0]).toMatchObject({ professionals: 2, verified: 1, referralsCompleted: 3 })
  })

  it('leaves out professionals who are closed to referrals or have no company', () => {
    const dir = buildCompanyDirectory([pro({ openForReferrals: false }), pro({ company: '   ' }), pro({ company: ' Beta ' })])
    expect(dir).toHaveLength(1)
    expect(dir[0].name).toBe('Beta')
  })

  it('collects distinct roles and locations', () => {
    const [c] = buildCompanyDirectory([
      pro({ openPositions: ['SDE', 'PM'], location: 'Pune' }),
      pro({ openPositions: ['SDE'], location: 'Pune' }),
    ])
    expect(c.roles).toEqual(['SDE', 'PM'])
    expect(c.locations).toEqual(['Pune'])
  })
})

describe('filterCompanies', () => {
  const dir = buildCompanyDirectory([
    pro({ company: 'Zeta', verified: true, industry: 'Fintech' }),
    pro({ company: 'Beta', openPositions: ['Data analyst'] }),
  ])
  it('matches on company name, industry or role', () => {
    expect(filterCompanies(dir, { q: 'fin', verifiedOnly: false }).map((c) => c.name)).toEqual(['Zeta'])
    expect(filterCompanies(dir, { q: 'analyst', verifiedOnly: false }).map((c) => c.name)).toEqual(['Beta'])
  })
  it('can show only companies with a verified professional', () => {
    expect(filterCompanies(dir, { q: '', verifiedOnly: true }).map((c) => c.name)).toEqual(['Zeta'])
  })
})

describe('companySearchHref', () => {
  it('links to Find professionals filtered by company', () => {
    expect(companySearchHref('/job-seeker', 'Zeta Labs')).toBe('/job-seeker/professionals?company=Zeta+Labs')
  })
  it('falls back to a text search when the name has a comma', () => {
    expect(companySearchHref('/job-seeker', 'Zeta, Inc')).toBe('/job-seeker/professionals?q=Zeta%2C+Inc')
  })
})
