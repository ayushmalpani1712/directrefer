import { describe, it, expect } from 'vitest'
import { safeHref, profileLink } from './safeHref'

describe('safeHref', () => {
  it('keeps web links', () => {
    expect(safeHref('https://jobs.example.com/apply?id=1')).toBe('https://jobs.example.com/apply?id=1')
    expect(safeHref('http://example.com')).toBe('http://example.com/')
  })

  it('adds https to bare domains', () => {
    expect(safeHref('example.com/me')).toBe('https://example.com/me')
  })

  it('refuses script and data links', () => {
    expect(safeHref('javascript:alert(1)')).toBeUndefined()
    expect(safeHref('  JavaScript:alert(1)')).toBeUndefined()
    expect(safeHref('data:text/html,<script>alert(1)</script>')).toBeUndefined()
    expect(safeHref('vbscript:msgbox(1)')).toBeUndefined()
  })

  it('returns nothing for empty values', () => {
    expect(safeHref('')).toBeUndefined()
    expect(safeHref(null)).toBeUndefined()
    expect(safeHref(undefined)).toBeUndefined()
  })
})

describe('profileLink', () => {
  it('turns a bare handle into the profile address for that site', () => {
    expect(profileLink('rahul-k', 'linkedin')).toBe('https://linkedin.com/in/rahul-k')
    expect(profileLink('rahulk', 'github')).toBe('https://github.com/rahulk')
  })
  it('keeps full addresses, with or without https', () => {
    expect(profileLink('https://www.linkedin.com/in/rahul-k', 'linkedin')).toBe('https://www.linkedin.com/in/rahul-k')
    expect(profileLink('github.com/rahulk', 'github')).toBe('https://github.com/rahulk')
    expect(profileLink('linkedin.com/in/rahul-k', 'linkedin')).toBe('https://linkedin.com/in/rahul-k')
    expect(profileLink('rahul.dev', 'web')).toBe('https://rahul.dev/')
  })
  it('refuses anything that is not a web link, and empty values', () => {
    expect(profileLink('javascript:alert(1)', 'linkedin')).toBeUndefined()
    expect(profileLink('  ', 'github')).toBeUndefined()
    expect(profileLink(null, 'web')).toBeUndefined()
  })
})
