import { describe, expect, it } from 'vitest'
import { REFERRAL_STAGES, referralProgress } from '@/lib/referralStage'

describe('referralProgress', () => {
  it('names the five real pipeline stages', () => {
    expect(REFERRAL_STAGES).toEqual(['Sent', 'In review', 'Accepted', 'Referred', 'Applied'])
  })

  it('counts completed stages for each open status', () => {
    expect(referralProgress('requested')).toEqual({ done: 1, ended: null })
    expect(referralProgress('under_review')).toEqual({ done: 2, ended: null })
    expect(referralProgress('accepted')).toEqual({ done: 3, ended: null })
    expect(referralProgress('referral_submitted')).toEqual({ done: 4, ended: null })
    expect(referralProgress('application_submitted')).toEqual({ done: 5, ended: null })
    expect(referralProgress('closed')).toEqual({ done: 5, ended: null })
  })

  it('marks a request that stopped early', () => {
    expect(referralProgress('declined')).toEqual({ done: 2, ended: 'declined' })
    expect(referralProgress('withdrawn')).toEqual({ done: 1, ended: 'withdrawn' })
    expect(referralProgress('expired')).toEqual({ done: 1, ended: 'expired' })
  })
})
