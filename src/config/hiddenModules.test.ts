import { describe, it, expect } from 'vitest'
import { isHiddenPath } from './features'

describe('isHiddenPath', () => {
  it('shows the job board, applications, bookmarks and screening to job seekers', () => {
    for (const p of ['/app/browse-jobs', '/app/applications', '/app/screening/abc', '/app/screening-results/abc', '/app/bookmarks', '/jobs/123']) {
      expect(isHiddenPath(p, 'student'), p).toBe(false)
    }
  })

  it('shows talent search and jobs to professionals', () => {
    for (const p of ['/app/talent', '/app/browse-jobs']) {
      expect(isHiddenPath(p, 'professional'), p).toBe(false)
    }
  })

  it('still hides the analytics pages from job seekers and professionals', () => {
    expect(isHiddenPath('/app/analytics', 'student')).toBe(true)
    expect(isHiddenPath('/app/analytics', 'professional')).toBe(true)
  })

  it('hides incentives, screening, scoring, acquisition and analytics from admins', () => {
    for (const p of ['/admin/incentives', '/admin/screening', '/admin/scoring', '/admin/acquisition', '/admin/analytics']) {
      expect(isHiddenPath(p, 'admin'), p).toBe(true)
    }
  })

  it('keeps the core referral flow visible', () => {
    for (const [p, r] of [['/app/dashboard', 'student'], ['/app/professionals', 'student'], ['/app/referrals', 'student'], ['/app/request-referral', 'student'], ['/app/companies', 'student'], ['/app/requests', 'professional'], ['/app/profile', 'professional'], ['/admin/users', 'admin'], ['/admin/approvals', 'admin'], ['/admin/referrals', 'admin'], ['/referral-jobs', 'student']] as const) {
      expect(isHiddenPath(p, r), p).toBe(false)
    }
  })

  it('leaves the recruiter workspace working for existing recruiters', () => {
    for (const p of ['/recruiter/jobs', '/recruiter/screening', '/recruiter/talent', '/recruiter/analytics', '/jobs/123', '/analytics']) {
      expect(isHiddenPath(p, 'recruiter'), p).toBe(false)
    }
  })

  it('does not match look-alike paths', () => {
    expect(isHiddenPath('/app/applications-help', 'student')).toBe(false)
    expect(isHiddenPath('/analyticsx', 'student')).toBe(false)
  })
})
