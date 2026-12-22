import { describe, it, expect } from 'vitest'
import { routeMeta, PUBLIC_ROUTES, DEFAULT_META } from './seo'

describe('routeMeta', () => {
  it('gives every public route its own title and a description that fits search results', () => {
    const titles = new Set<string>()
    for (const path of PUBLIC_ROUTES) {
      const m = routeMeta(path)
      expect(m.title, path).not.toBe(DEFAULT_META.title)
      expect(m.description.length, path).toBeGreaterThan(50)
      expect(m.description.length, path).toBeLessThanOrEqual(160)
      expect(m.noindex, path).toBe(false)
      titles.add(m.title)
    }
    expect(titles.size).toBe(PUBLIC_ROUTES.length)
  })

  it('covers dynamic public pages', () => {
    expect(routeMeta('/guides/how-to-get-a-referral').noindex).toBe(false)
    expect(routeMeta('/guides/zz-nope').noindex).toBe(true)
    expect(routeMeta('/referral/google').title).toMatch(/google/i)
    expect(routeMeta('/referral/google/software-engineer').title).toMatch(/software engineer/i)
  })

  it('keeps company profiles indexable and people profiles out of search', () => {
    expect(routeMeta('/professionals/asha-k').noindex).toBe(true)
    expect(routeMeta('/company/acme').noindex).toBe(false)
  })

  it('keeps job seeker profiles out of search until their indexing switch is enforced', () => {
    expect(routeMeta('/job-seekers/ravi-m').noindex).toBe(true)
  })

  it('keeps app, auth and admin pages out of search', () => {
    for (const p of ['/dashboard', '/job-seeker/referrals', '/professional/referrals', '/recruiter/jobs', '/admin/users', '/settings', '/messages', '/notifications', '/login', '/bookmarks', '/activity', '/forgot-password', '/reset-password', '/verify-email', '/auth/callback', '/jobs/123', '/forbidden', '/server-error']) {
      expect(routeMeta(p).noindex, p).toBe(true)
    }
  })

  it('leaves the sign-in page text as it is', () => {
    expect(routeMeta('/login')).toEqual({ title: 'Sign In', description: 'Sign in to your DirectRefer account. Access referrals, messaging, and analytics.', noindex: true })
  })
})
