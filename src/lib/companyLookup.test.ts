import { describe, expect, it } from 'vitest'
import { companyMonogram, domainFromEmail, domainFromInput, logoUrlForDomain } from './companyLookup'

describe('domainFromInput', () => {
  it('accepts a website typed any way', () => {
    expect(domainFromInput('https://www.TinyStartup.io/about')).toBe('tinystartup.io')
    expect(domainFromInput('tinystartup.io')).toBe('tinystartup.io')
  })
  it('refuses text that is not a website', () => {
    expect(domainFromInput('Tiny Startup')).toBeNull()
    expect(domainFromInput('localhost')).toBeNull()
    expect(domainFromInput('')).toBeNull()
  })
})

describe('domainFromEmail', () => {
  it('reads the company website from a work email', () => {
    expect(domainFromEmail('asha@tinystartup.io')).toBe('tinystartup.io')
  })
  it('ignores personal and college mailboxes', () => {
    expect(domainFromEmail('asha@gmail.com')).toBeNull()
    expect(domainFromEmail('asha@iitb.ac.in')).toBeNull()
    expect(domainFromEmail('asha@college.edu')).toBeNull()
    expect(domainFromEmail('not-an-email')).toBeNull()
  })
})

describe('logoUrlForDomain', () => {
  it('always points at our own address', () => {
    expect(logoUrlForDomain('TinyStartup.io')).toBe('/api/company?logo=tinystartup.io')
    expect(logoUrlForDomain('https://evil.example/x.png?a=b')).toBe('/api/company?logo=evil.example')
    expect(logoUrlForDomain('nope')).toBeNull()
  })
})

describe('companyMonogram', () => {
  it('makes one or two letters from the name', () => {
    expect(companyMonogram('Tiny Startup Labs')).toBe('TS')
    expect(companyMonogram('Accenture')).toBe('AC')
    expect(companyMonogram('  ')).toBe('?')
  })
})
