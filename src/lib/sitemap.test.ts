import { describe, it, expect } from 'vitest'
import { buildSitemap, sitemapEntries, isTestAccount } from './sitemap'

describe('sitemapEntries', () => {
  const entries = sitemapEntries([{ slug: 'asha-k', full_name: 'Asha K' }, { slug: null, id: 'u-2', full_name: 'Ravi M' }, { slug: 'e2e-pro', full_name: 'E2E Test Professional' }])
  const paths = entries.map((e) => e.path)

  it('lists the public pages, guides and company referral pages', () => {
    expect(paths).toContain('/')
    expect(paths).toContain('/guides/how-to-be-a-good-professional')
    expect(paths).toContain('/referral/google-india')
    expect(paths).not.toContain('/guides/how-to-be-a-good-referrer')
  })

  it('lists professional profiles but never sign-in, app pages or test accounts', () => {
    expect(paths).toContain('/professionals/asha-k')
    expect(paths).toContain('/professionals/u-2')
    expect(paths).not.toContain('/professionals/e2e-pro')
    expect(paths.some((p) => /^\/(login|dashboard|job-seeker|admin|job-seekers)/.test(p))).toBe(false)
  })

  it('has no duplicates', () => {
    expect(new Set(paths).size).toBe(paths.length)
  })
})

describe('buildSitemap', () => {
  it('writes valid, escaped XML', () => {
    const xml = buildSitemap([{ path: '/a?b=1&c=2', priority: '0.5', changefreq: 'weekly' }], 'https://www.directrefer.in')
    expect(xml).toContain('<loc>https://www.directrefer.in/a?b=1&amp;c=2</loc>')
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
  })
})

describe('isTestAccount', () => {
  it('spots seeded test users', () => {
    expect(isTestAccount('E2E Test Student')).toBe(true)
    expect(isTestAccount('QA Bot')).toBe(true)
    expect(isTestAccount('Testa Rossi')).toBe(false)
  })
})
