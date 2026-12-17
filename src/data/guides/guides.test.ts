import { describe, expect, it } from 'vitest'
import { GUIDES, guideWordCount } from './index'
import { PUBLIC_ROUTES } from '@/lib/seo'
import { getCompanyBySlug } from '@/data/referral-seo'

describe('guides', () => {
  it.each(GUIDES.map((g) => [g.slug, g] as const))('%s is a full article with real dates', (_slug, guide) => {
    expect(guideWordCount(guide)).toBeGreaterThanOrEqual(1200)
    expect(guide.published <= guide.updated).toBe(true)
  })

  it.each(GUIDES.map((g) => [g.slug, g] as const))('%s links only to pages that exist, including a company and an audience page', (_slug, guide) => {
    const links = [...JSON.stringify(guide).matchAll(/\]\((\/[^)]*)\)/g)].map((m) => m[1])
    for (const link of links) {
      const company = link.match(/^\/referral\/(.+)$/)
      expect(company ? Boolean(getCompanyBySlug(company[1])) : PUBLIC_ROUTES.includes(link), link).toBe(true)
    }
    expect(links.some((l) => /^\/referral\/./.test(l))).toBe(true)
    expect(links.some((l) => l.startsWith('/for/'))).toBe(true)
  })

  it('matches the guides listed in the sitemap', () => {
    expect(GUIDES.map((g) => `/guides/${g.slug}`).sort()).toEqual(PUBLIC_ROUTES.filter((p) => p.startsWith('/guides/')).sort())
  })
})
