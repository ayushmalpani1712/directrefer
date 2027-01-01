import { describe, expect, it } from 'vitest'
import { isAcceptedStatus, isRealUser, isTestEmail, statusBreakdown, weekStartMonday } from './realData'

describe('isRealUser', () => {
  it('leaves out test, demo, deleted and admin accounts', () => {
    expect(isRealUser({ id: '1', role: 'job_seeker', email: 'a@gmail.com' })).toBe(true)
    expect(isRealUser({ id: '2', role: 'job_seeker', email: 'e2e-student@directrefer.in' })).toBe(false)
    expect(isRealUser({ id: '3', role: 'professional', email: 'pro@site.test' })).toBe(false)
    expect(isRealUser({ id: '4', role: 'admin', email: 'boss@gmail.com' })).toBe(false)
    expect(isRealUser({ id: '5', role: 'job_seeker', email: 'b@gmail.com', is_demo: true })).toBe(false)
    expect(isRealUser({ id: '6', role: 'job_seeker', email: 'c@gmail.com', deleted_at: '2026-12-01' })).toBe(false)
  })
  it('matches the same addresses as the growth numbers', () => {
    expect(isTestEmail('x@example.com')).toBe(true)
    expect(isTestEmail('x@mailinator.com')).toBe(true)
    expect(isTestEmail('contest@gmail.com')).toBe(false)
  })
})

describe('statusBreakdown', () => {
  it('splits withdrawn from expired and uses the names shown on the Referrals page', () => {
    const rows = statusBreakdown([
      { status: 'pending', pipeline_stage: 'requested' },
      { status: 'expired', pipeline_stage: 'expired' },
      { status: 'expired', pipeline_stage: 'withdrawn' },
      { status: 'accepted', pipeline_stage: 'accepted' },
    ])
    expect(rows).toEqual([
      { status: 'Sent', count: 1 },
      { status: 'Accepted', count: 1 },
      { status: 'Withdrawn', count: 1 },
      { status: 'Expired', count: 1 },
    ])
  })
})

describe('isAcceptedStatus', () => {
  it('counts a request as accepted once it is accepted, referred or applied', () => {
    expect(['accepted', 'referral_submitted', 'application_submitted', 'pending', 'expired'].map(isAcceptedStatus)).toEqual([true, true, true, false, false])
  })
})

describe('weekStartMonday', () => {
  it('starts the week on Monday', () => {
    expect(weekStartMonday(new Date(2026, 11, 27, 15)).getDate()).toBe(21)
    expect(weekStartMonday(new Date(2026, 11, 28, 9)).getDate()).toBe(28)
  })
})
