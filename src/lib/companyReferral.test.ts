import { describe, expect, it } from 'vitest'
import { COMPANIES } from '@/data/referral-seo'
import { companyAdvice, companyMeta, companyStats, isSameCompany } from './companyReferral'

const google = COMPANIES.find((c) => c.slug === 'google-india')!
const user = (id: string, verified: boolean) => ({ id, verified, professional_verified: false, work_email_verified: false })

describe('company referral data', () => {
  it('matches company names written in different ways, but not different companies', () => {
    expect(isSameCompany('Google', 'Google India')).toBe(true)
    expect(isSameCompany('GOOGLE INDIA PVT. LTD.', 'Google India')).toBe(true)
    expect(isSameCompany('Googleplex Cafe', 'Google India')).toBe(false)
    expect(isSameCompany(null, 'Google India')).toBe(false)
    expect(isSameCompany('India', 'India')).toBe(false)
  })

  it('counts only verified professionals who are open to referrals', () => {
    const pros = [
      { user_id: 'a', company_name: 'Google', open_for_referrals: true },
      { user_id: 'b', company_name: 'Google', open_for_referrals: false },
      { user_id: 'c', company_name: 'Google', open_for_referrals: true },
      { user_id: 'd', company_name: 'Infosys', open_for_referrals: true },
    ]
    const stats = companyStats(google, pros, [user('a', true), user('b', true), user('c', false), user('d', true)], [])
    expect(stats).toEqual({ open: 1, roles: [] })
    expect(companyMeta(google, stats).noindex).toBe(false)
  })

  it('keeps a page with no professionals and no roles out of search', () => {
    expect(companyMeta(google).noindex).toBe(true)
  })

  it('gives every company its own short title and description, and two paragraphs that name it', () => {
    const titles = new Set<string>()
    const descriptions = new Set<string>()
    for (const c of COMPANIES) {
      const m = companyMeta(c)
      expect(`${m.title} | DirectRefer`.length, c.slug).toBeLessThanOrEqual(60)
      expect(m.description.length, c.slug).toBeLessThanOrEqual(160)
      titles.add(m.title)
      descriptions.add(m.description)
      for (const p of companyAdvice(c)) expect(p).toContain(c.name)
    }
    expect(titles.size).toBe(COMPANIES.length)
    expect(descriptions.size).toBe(COMPANIES.length)
  })
})
