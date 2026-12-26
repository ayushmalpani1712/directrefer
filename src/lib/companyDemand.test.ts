import { describe, expect, it } from 'vitest'
import { companyFromSearch, demandCompanyName } from './companyDemand'

describe('companyFromSearch', () => {
  it('recognises well-known companies whatever the letter case', () => {
    expect(companyFromSearch('zomato')).toBe('Zomato')
    expect(companyFromSearch(' GOOGLE ')).toBe('Google')
    expect(companyFromSearch('google india')).toBe('Google')
  })
  it('recognises companies that people on the site work at', () => {
    expect(companyFromSearch('directrefer', ['Directrefer'])).toBe('Directrefer')
  })
  it('recognises names that end like a company', () => {
    expect(companyFromSearch('Sunrise Technologies')).toBe('Sunrise Technologies')
    expect(companyFromSearch('Mehta Motors Pvt Ltd')).toBe('Mehta Motors Pvt Ltd')
  })
  it('ignores people, skills and random words', () => {
    expect(companyFromSearch('Rahul Sharma')).toBeNull()
    expect(companyFromSearch('python')).toBeNull()
    expect(companyFromSearch('asdfgh')).toBeNull()
    expect(companyFromSearch('tech')).toBeNull()
    expect(companyFromSearch('goog')).toBeNull()
  })
})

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
