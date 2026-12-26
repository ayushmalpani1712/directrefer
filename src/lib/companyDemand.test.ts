import { describe, expect, it } from 'vitest'
import { demandCompanyName } from './companyDemand'

describe('demandCompanyName', () => {
  it('tidies a typed company name', () => {
    expect(demandCompanyName('  Tata   Motors ')).toBe('Tata Motors')
  })
  it('refuses things that are not a company name', () => {
    expect(demandCompanyName('a')).toBeNull()
    expect(demandCompanyName('12345')).toBeNull()
    expect(demandCompanyName('https://jobs.acme.com/123')).toBeNull()
    expect(demandCompanyName('me@acme.com')).toBeNull()
    expect(demandCompanyName('x'.repeat(81))).toBeNull()
  })
})
