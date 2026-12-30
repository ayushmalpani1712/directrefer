import { describe, expect, it } from 'vitest'
import { cleanDomain, cleanQuery, cleanSuggestions, imageType, logoSources } from '../../api/_shared/companyLookup.js'

describe('cleanDomain', () => {
  it('reduces a website, link or email to a bare domain', () => {
    expect(cleanDomain('https://www.Accenture.com/in-en/careers?x=1')).toBe('accenture.com')
    expect(cleanDomain('asha@tinystartup.io')).toBe('tinystartup.io')
    expect(cleanDomain('  jobs.tinystartup.co.in. ')).toBe('jobs.tinystartup.co.in')
  })
  it('refuses anything that is not a public domain name', () => {
    for (const bad of ['', 'localhost', '127.0.0.1', 'http://10.0.0.5/x', 'a b.com', 'x.c', 'evil.com@', '-bad.com', 'a'.repeat(120) + '.com', null, 42]) expect(cleanDomain(bad)).toBeNull()
  })
})

describe('cleanQuery', () => {
  it('needs two letters and trims long text', () => {
    expect(cleanQuery('a')).toBeNull()
    expect(cleanQuery('  acc   enture ')).toBe('acc enture')
    expect(cleanQuery('x'.repeat(200))).toHaveLength(60)
  })
})

describe('cleanSuggestions', () => {
  it('keeps name and domain only, drops bad rows and repeats, caps the list', () => {
    const rows = [
      { name: 'Accenture', domain: 'accenture.com', logo: 'https://tracker.example/a.png' },
      { name: 'Accenture again', domain: 'ACCENTURE.com' },
      { name: '', domain: 'x.com' },
      { name: 'Bad', domain: 'not a domain' },
      ...Array.from({ length: 10 }, (_, i) => ({ name: `Co ${i}`, domain: `co${i}.com` })),
    ]
    const out = cleanSuggestions(rows)
    expect(out[0]).toEqual({ name: 'Accenture', domain: 'accenture.com' })
    expect(out).toHaveLength(6)
    expect(out.every((r) => Object.keys(r).join() === 'name,domain')).toBe(true)
    expect(cleanSuggestions('nope')).toEqual([])
  })
})

describe('logo helpers', () => {
  it('only ever asks the two fixed icon services', () => {
    const urls = logoSources('tinystartup.io')
    expect([...new Set(urls.map((u) => new URL(u).host))]).toEqual(['www.google.com', 'icons.duckduckgo.com'])
    expect(urls).toHaveLength(4)
    expect(urls.some((u) => u.includes('www.tinystartup.io'))).toBe(true)
  })
  it('passes pictures and refuses pages or scripts', () => {
    expect(imageType('image/png; charset=binary')).toBe('image/png')
    expect(imageType('image/svg+xml')).toBeNull()
    expect(imageType('text/html')).toBeNull()
  })
})
