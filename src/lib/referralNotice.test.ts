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
