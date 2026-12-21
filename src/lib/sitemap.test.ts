import { describe, it, expect } from 'vitest'
import { buildSitemap, sitemapEntries, isTestAccount } from './sitemap'
import { staticPages, NO_LIVE_DATA } from './staticMeta'

const user = (id: string) => ({ id, verified: true, professional_verified: false, work_email_verified: false })

describe('sitemapEntries', () => {
  const entries = sitemapEntries(staticPages(), [{ slug: 'asha-k', full_name: 'Asha K' }, { slug: null, id: 'u-2', full_name: 'Ravi M' }, { slug: 'e2e-pro', full_name: 'E2E Test Professional' }])
  const paths = entries.map((e) => e.path)

  it('lists the public pages and guides, with no made-up change dates', () => {
    expect(paths).toContain('/')
    expect(paths).toContain('/referral')
    expect(paths).toContain('/guides/how-to-be-a-good-professional')
    expect(paths).not.toContain('/guides/how-to-be-a-good-referrer')
    for (const e of entries) expect(e.lastmod, e.path).toBeUndefined()
    expect(buildSitemap(entries, 'https://www.directrefer.in')).not.toContain('<lastmod>')
  })

  it('lists the jobs page only when there is an open role', () => {
    expect(paths).not.toContain('/referral-jobs')
    const live = { ...NO_LIVE_DATA, loaded: true, jobs: [{ id: 'j1' }] } as unknown as typeof NO_LIVE_DATA
    expect(sitemapEntries(staticPages(live)).map((e) => e.path)).toContain('/referral-jobs')
  })

  it('leaves out company pages that have no professionals or roles, and lists the ones that do', () => {
    expect(paths.some((p) => /^\/referral\/./.test(p))).toBe(false)
    const live = { ...NO_LIVE_DATA, pros: [{ user_id: 'a', company_name: 'Infosys', open_for_referrals: true }], users: [user('a')] }
    const withData = sitemapEntries(staticPages(live)).map((e) => e.path)
    expect(withData.filter((p) => /^\/referral\/./.test(p))).toEqual(['/referral/infosys'])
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
  it('writes valid, escaped XML with the last change date', () => {
    const xml = buildSitemap([{ path: '/a?b=1&c=2', priority: '0.5', changefreq: 'weekly', lastmod: '2026-12-18' }], 'https://www.directrefer.in')
    expect(xml).toContain('<loc>https://www.directrefer.in/a?b=1&amp;c=2</loc>')
    expect(xml).toContain('<lastmod>2026-12-18</lastmod>')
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
