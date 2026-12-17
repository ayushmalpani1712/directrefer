import { describe, it, expect } from 'vitest'
import { isHiddenPath } from './features'

describe('isHiddenPath', () => {
  it('hides the job board, applications, alerts, bookmarks, screening and analytics from job seekers', () => {
    for (const p of ['/job-seeker/browse-jobs', '/job-seeker/applications', '/job-seeker/screening/abc', '/job-seeker/screening-results/abc', '/job-seeker/job-alerts', '/job-seeker/bookmarks', '/bookmarks', '/job-seeker/analytics', '/analytics', '/jobs/123']) {
      expect(isHiddenPath(p, 'student'), p).toBe(true)
    }
  })

  it('hides talent search, jobs and analytics from professionals', () => {
    for (const p of ['/professional/talent', '/professional/browse-jobs', '/professional/analytics']) {
      expect(isHiddenPath(p, 'professional'), p).toBe(true)
    }
  })

  it('hides incentives, screening, scoring, acquisition and analytics from admins', () => {
    for (const p of ['/admin/incentives', '/admin/screening', '/admin/scoring', '/admin/acquisition', '/admin/analytics']) {
      expect(isHiddenPath(p, 'admin'), p).toBe(true)
    }
  })

  it('keeps the core referral flow visible', () => {
    for (const [p, r] of [['/job-seeker/dashboard', 'student'], ['/job-seeker/professionals', 'student'], ['/job-seeker/referrals', 'student'], ['/job-seeker/request-referral', 'student'], ['/job-seeker/companies', 'student'], ['/professional/referrals', 'professional'], ['/professional/profile', 'professional'], ['/admin/users', 'admin'], ['/admin/approvals', 'admin'], ['/admin/referrals', 'admin'], ['/job-seeker/activity', 'student'], ['/referral-jobs', 'student']] as const) {
      expect(isHiddenPath(p, r), p).toBe(false)
    }
  })

  it('leaves the recruiter workspace working for existing recruiters', () => {
    for (const p of ['/recruiter/jobs', '/recruiter/screening', '/recruiter/talent', '/recruiter/analytics', '/jobs/123', '/analytics']) {
      expect(isHiddenPath(p, 'recruiter'), p).toBe(false)
    }
  })

  it('does not match look-alike paths', () => {
    expect(isHiddenPath('/job-seeker/applications-help', 'student')).toBe(false)
    expect(isHiddenPath('/analyticsx', 'student')).toBe(false)
  })
})
