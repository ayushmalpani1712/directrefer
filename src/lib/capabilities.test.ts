import { describe, it, expect } from 'vitest'
import { capabilitiesFor, indicatorsFor } from '@/lib/capabilities'

const base = { role: 'individual' as const, origin: 'job_seeker' as const, professionalVerified: false }

describe('capabilitiesFor', () => {
  it('lets every individual ask for a referral', () => {
    expect(capabilitiesFor(base).canRequestReferral).toBe(true)
    expect(capabilitiesFor({ ...base, role: 'recruiter' }).canRequestReferral).toBe(false)
  })

  it('makes someone available with company, job title and the switch, without any verification', () => {
    const caps = capabilitiesFor({ ...base, company: 'Acme', jobTitle: 'Engineer', acceptsReferrals: true })
    expect(caps.hasWork).toBe(true)
    expect(caps.verifiedProfessional).toBe(false)
    expect(caps.availableForReferrals).toBe(true)
    expect(caps.canReceiveRequests).toBe(true)
    expect(caps.canViewCandidates).toBe(true)
  })

  it('still needs the switch and both company and job title', () => {
    const on = { ...base, company: 'Acme', jobTitle: 'Engineer', acceptsReferrals: true }
    expect(capabilitiesFor({ ...on, acceptsReferrals: false }).availableForReferrals).toBe(false)
    expect(capabilitiesFor({ ...on, jobTitle: ' ' }).availableForReferrals).toBe(false)
    expect(capabilitiesFor({ ...on, company: '' }).availableForReferrals).toBe(false)
    expect(capabilitiesFor({ ...on, jobTitle: ' ' }).canViewCandidates).toBe(false)
    expect(capabilitiesFor({ ...base, acceptsReferrals: true }).canReceiveRequests).toBe(false)
  })

  it('keeps verification as an optional badge', () => {
    const plain = capabilitiesFor({ ...base, company: 'Acme', jobTitle: 'Engineer', acceptsReferrals: true })
    const checked = capabilitiesFor({ ...base, professionalVerified: true, company: 'Acme', jobTitle: 'Engineer', acceptsReferrals: true })
    expect(plain.verifiedProfessional).toBe(false)
    expect(checked.verifiedProfessional).toBe(true)
    expect(checked.availableForReferrals).toBe(true)
    expect(capabilitiesFor({ ...base, professionalVerified: true }).approvedProfessional).toBe(true)
    expect(capabilitiesFor({ ...base, profileReviewed: true }).approvedProfessional).toBe(true)
  })

  it('never shows the old deadline notice to someone who has filled in their work', () => {
    const during = Date.parse('2027-01-25T23:00:00+05:30')
    const legacy = { ...base, origin: 'professional' as const, now: during }
    expect(capabilitiesFor(legacy).approvedProfessional).toBe(true)
    expect(capabilitiesFor({ ...legacy, company: 'Acme', jobTitle: 'Engineer' }).onGrace).toBe(false)
  })

  it('keeps recruiter and admin permissions separate from individual ones', () => {
    const rec = capabilitiesFor({ role: 'recruiter', origin: null, professionalVerified: true, company: 'Acme', jobTitle: 'HR', acceptsReferrals: true })
    expect(rec.individual).toBe(false)
    expect(rec.verifiedProfessional).toBe(false)
    expect(rec.availableForReferrals).toBe(false)
    expect(rec.canViewCandidates).toBe(true)
  })

  it('keeps job search private unless switched on', () => {
    expect(capabilitiesFor(base).openToOpportunities).toBe(false)
    expect(capabilitiesFor({ ...base, openToOpportunities: true }).openToOpportunities).toBe(true)
  })
})

describe('indicatorsFor', () => {
  it('shows only what applies and never an identity label', () => {
    expect(indicatorsFor({})).toEqual([])
    expect(indicatorsFor({ openToOpportunities: true, availableForReferrals: true, verifiedProfessional: true }).map((i) => i.label))
      .toEqual(['Verified Professional', 'Available for Referrals', 'Open to Opportunities'])
  })
})
