import { describe, it, expect } from 'vitest'
import { referralUpdateNotice } from './referralNotice'

describe('referralUpdateNotice', () => {
  it('tells the job seeker when the professional acts', () => {
    expect(referralUpdateNotice('accepted', 'SDE')).toEqual({ title: 'Referral accepted', body: 'Your request for SDE was accepted.' })
    expect(referralUpdateNotice('rejected', 'SDE')).toEqual({ title: 'Referral declined', body: 'Your request for SDE was declined.' })
    expect(referralUpdateNotice('referral_submitted', 'SDE')).toEqual({ title: 'Referral submitted', body: 'Your referral for SDE was submitted.' })
  })

  it('stays quiet for the job seeker’s own actions and for expiry', () => {
    for (const s of ['pending', 'expired', 'application_submitted', 'closed', undefined]) {
      expect(referralUpdateNotice(s, 'SDE')).toBeNull()
    }
  })
})

import { createReferralStatusTracker } from './referralNotice'

describe('createReferralStatusTracker', () => {
  it('reports a change the first time a referral reaches a status', () => {
    const t = createReferralStatusTracker()
    t.seed([{ id: 'r1', status: 'pending' }])
    expect(t.changed('r1', 'accepted')).toBe(true)
  })

  it('reports no change when the same status arrives again', () => {
    const t = createReferralStatusTracker()
    t.seed([{ id: 'r1', status: 'pending' }])
    t.changed('r1', 'accepted')
    expect(t.changed('r1', 'accepted')).toBe(false)
    expect(t.changed('r1', 'accepted')).toBe(false)
  })

  it('reports no change for a referral that was already at that status when loaded', () => {
    const t = createReferralStatusTracker()
    t.seed([{ id: 'r1', status: 'accepted' }])
    expect(t.changed('r1', 'accepted')).toBe(false)
  })

  it('reports each later status once', () => {
    const t = createReferralStatusTracker()
    t.seed([{ id: 'r1', status: 'pending' }])
    expect(t.changed('r1', 'accepted')).toBe(true)
    expect(t.changed('r1', 'referral_submitted')).toBe(true)
    expect(t.changed('r1', 'referral_submitted')).toBe(false)
  })

  it('does not let a later reload hide a change that has not been announced yet', () => {
    const t = createReferralStatusTracker()
    t.seed([{ id: 'r1', status: 'pending' }])
    t.seed([{ id: 'r1', status: 'accepted' }])
    expect(t.changed('r1', 'accepted')).toBe(true)
  })

  it('reports a change for a referral it has never seen, and nothing without an id or status', () => {
    const t = createReferralStatusTracker()
    expect(t.changed('new', 'accepted')).toBe(true)
    expect(t.changed(undefined, 'accepted')).toBe(false)
    expect(t.changed('r2', undefined)).toBe(false)
  })

  it('forgets everything when cleared', () => {
    const t = createReferralStatusTracker()
    t.seed([{ id: 'r1', status: 'accepted' }])
    t.clear()
    expect(t.changed('r1', 'accepted')).toBe(true)
  })
})
