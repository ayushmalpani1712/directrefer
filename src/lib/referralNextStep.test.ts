import { describe, it, expect } from 'vitest'
import { referralNextStep } from './referralNextStep'

const ctx = { name: 'Priya', company: 'Acme' }

describe('referralNextStep', () => {
  it('uses the brief copy for the requester, with names filled in', () => {
    expect(referralNextStep('requested', 'requester', ctx)).toBe('Waiting for Priya to review.')
    expect(referralNextStep('accepted', 'requester', ctx)).toBe('Priya will submit your referral. You’ll get a notification.')
    expect(referralNextStep('referral_submitted', 'requester', ctx)).toBe('Priya says your referral is submitted. Confirm it when the company contacts you.')
    expect(referralNextStep('application_submitted', 'requester', ctx)).toBe('You confirmed the referral. Tell us when interviews start.')
    expect(referralNextStep('declined', 'requester', ctx)).toBe('Try another professional at Acme.')
    expect(referralNextStep('withdrawn', 'requester', ctx)).toBe('Try another professional at Acme.')
  })

  it('falls back to generic words when name or company is missing', () => {
    expect(referralNextStep('requested', 'requester')).toBe('Waiting for the professional to review.')
    expect(referralNextStep('declined', 'requester')).toBe('Try another professional at the company.')
  })

  it('tells the professional what they need to do', () => {
    expect(referralNextStep('requested', 'professional', ctx)).toBe('Review Priya’s request and accept or decline.')
    expect(referralNextStep('accepted', 'professional', ctx)).toBe('Submit Priya’s referral at Acme, then mark it submitted.')
    expect(referralNextStep('referral_submitted', 'professional', ctx)).toBe('Waiting for Priya to confirm the referral reached them.')
  })

  it('returns null when nothing is left to do', () => {
    expect(referralNextStep('closed', 'requester', ctx)).toBeNull()
    expect(referralNextStep('withdrawn', 'professional', ctx)).toBeNull()
    expect(referralNextStep('declined', 'professional', ctx)).toBeNull()
  })
})

describe('expired request copy', () => {
  it('tells the seeker the request timed out and what to do next', () => {
    expect(referralNextStep('expired', 'requester', { company: 'Acme' })).toBe('No reply in 14 days. Try another professional at Acme.')
  })

  it('tells the professional the request expired', () => {
    expect(referralNextStep('expired', 'professional')).toBe('This request expired without a reply.')
  })
})
