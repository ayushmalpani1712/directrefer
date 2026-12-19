import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mapNotificationType, notificationRoute } from './notificationMapping'

const hidden = vi.hoisted(() => ({ paths: [] as string[] }))

vi.mock('@/config/features', () => ({
  isHiddenPath: (pathname: string, role: string | null) => role !== 'recruiter' && hidden.paths.some((p) => pathname === p || pathname.startsWith(p + '/')),
}))

beforeEach(() => { hidden.paths = [] })

describe('mapNotificationType', () => {
  it('gives every referral update its own type instead of a generic system notice', () => {
    expect(mapNotificationType('referral_accepted')).toBe('accepted')
    expect(mapNotificationType('referral_rejected')).toBe('rejected')
    expect(mapNotificationType('referral_declined')).toBe('declined')
    expect(mapNotificationType('referral_submitted')).toBe('referral_submitted')
    expect(mapNotificationType('application_submitted')).toBe('application_submitted')
    expect(mapNotificationType('referral_closed')).toBe('closed')
    expect(mapNotificationType('referral_withdrawn')).toBe('closed')
    expect(mapNotificationType('referral_under_review')).toBe('view')
  })
  it('keeps the existing mappings for requests, messages and reminders', () => {
    expect(mapNotificationType('referral_request')).toBe('reminder')
    expect(mapNotificationType('message')).toBe('message')
    expect(mapNotificationType('reminder')).toBe('reminder')
    expect(mapNotificationType('job_match')).toBe('system')
  })
  it('falls back to system for anything unknown', () => {
    expect(mapNotificationType('something_new')).toBe('system')
  })
})

describe('notificationRoute', () => {
  it('sends referral notifications to the referrals page that exists for the role', () => {
    expect(notificationRoute('referral', 'r1', '/job-seeker')).toBe('/job-seeker/referrals')
    expect(notificationRoute('referral', 'r1', '/professional')).toBe('/professional/referrals')
    expect(notificationRoute('referral', 'r1', '/admin')).toBe('/admin/referrals')
  })
  it('does not link recruiters to a referrals page they do not have', () => {
    expect(notificationRoute('referral', 'r1', '/recruiter')).toBeNull()
  })
  it('keeps the other destinations', () => {
    expect(notificationRoute('application', 'a1', '/job-seeker')).toBe('/job-seeker/applications')
    expect(notificationRoute('screening', 's1', '/job-seeker')).toBe('/job-seeker/screening-results/s1')
    expect(notificationRoute('message', 'm1', '/professional')).toBe('/messages')
    expect(notificationRoute(null, 'x', '/job-seeker')).toBeNull()
  })
})

describe('notificationRoute with switched-off pages', () => {
  it('gives no link when the destination page is switched off', () => {
    hidden.paths = ['/professional/talent', '/job-seeker/applications', '/job-seeker/screening-results']
    expect(notificationRoute('match', 'm1', '/professional')).toBeNull()
    expect(notificationRoute('application', 'a1', '/job-seeker')).toBeNull()
    expect(notificationRoute('screening', 's1', '/job-seeker')).toBeNull()
  })
  it('still links to pages that are on', () => {
    hidden.paths = ['/professional/talent']
    expect(notificationRoute('referral', 'r1', '/professional')).toBe('/professional/referrals')
    expect(notificationRoute('message', 'm1', '/professional')).toBe('/messages')
  })
  it('links to the talent page again once it is switched back on', () => {
    expect(notificationRoute('match', 'm1', '/professional')).toBe('/professional/talent')
  })
})
