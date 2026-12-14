import { describe, it, expect } from 'vitest'
import { referralNextStep } from './referralNextStep'

describe('referralNextStep', () => {
  it('tells the requester what happens next at each stage', () => {
    expect(referralNextStep('requested', 'requester')).toMatch(/waiting/i)
    expect(referralNextStep('accepted', 'requester')).toMatch(/submit/i)
    expect(referralNextStep('referral_submitted', 'requester')).toMatch(/apply/i)
    expect(referralNextStep('application_submitted', 'requester')).toMatch(/close/i)
    expect(referralNextStep('declined', 'requester')).toMatch(/another/i)
  })

  it('tells the professional what they need to do', () => {
    expect(referralNextStep('requested', 'professional')).toMatch(/review/i)
    expect(referralNextStep('accepted', 'professional')).toMatch(/submit/i)
    expect(referralNextStep('referral_submitted', 'professional')).toMatch(/candidate/i)
  })

  it('returns null when nothing is left to do', () => {
    expect(referralNextStep('closed', 'requester')).toBeNull()
    expect(referralNextStep('withdrawn', 'professional')).toBeNull()
  })
})
