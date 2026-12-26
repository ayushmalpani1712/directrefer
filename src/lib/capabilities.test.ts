import { describe, it, expect } from 'vitest'
import { capabilitiesFor, indicatorsFor } from '@/lib/capabilities'

const base = { role: 'individual' as const, origin: 'job_seeker' as const, professionalVerified: false }

describe('capabilitiesFor', () => {
  it('lets every individual ask for a referral', () => {
    expect(capabilitiesFor(base).canRequestReferral).toBe(true)
    expect(capabilitiesFor({ ...base, role: 'recruiter' }).canRequestReferral).toBe(false)
  })

  it('does not make someone available just because company and job title are filled', () => {
    const caps = capabilitiesFor({ ...base, company: 'Acme', jobTitle: 'Engineer', acceptsReferrals: true })
    expect(caps.hasWork).toBe(true)
    expect(caps.availableForReferrals).toBe(false)
    expect(caps.canReceiveRequests).toBe(false)
    expect(caps.canViewCandidates).toBe(false)
  })

  it('needs verification, the switch, and company with job title together', () => {
    const on = { ...base, professionalVerified: true, company: 'Acme', jobTitle: 'Engineer', acceptsReferrals: true }
    expect(capabilitiesFor(on).availableForReferrals).toBe(true)
    expect(capabilitiesFor({ ...on, acceptsReferrals: false }).availableForReferrals).toBe(false)
    expect(capabilitiesFor({ ...on, jobTitle: ' ' }).availableForReferrals).toBe(false)
    expect(capabilitiesFor({ ...on, professionalVerified: false }).availableForReferrals).toBe(false)
  })

  it('gives existing professionals 30 days, then needs verification or an admin-approved review', () => {
    const legacy = { ...base, origin: 'professional' as const, company: 'Acme', jobTitle: 'Engineer', acceptsReferrals: true }
    const during = Date.parse('2027-01-25T23:00:00+05:30')
    const after = Date.parse('2027-01-26T00:00:01+05:30')
    expect(capabilitiesFor({ ...legacy, now: during }).onGrace).toBe(true)
    expect(capabilitiesFor({ ...legacy, now: during }).availableForReferrals).toBe(true)
    expect(capabilitiesFor({ ...legacy, now: after }).approvedProfessional).toBe(false)
    expect(capabilitiesFor({ ...legacy, now: after }).availableForReferrals).toBe(false)
    expect(capabilitiesFor({ ...legacy, now: after, professionalVerified: true }).approvedProfessional).toBe(true)
    expect(capabilitiesFor({ ...legacy, now: after, profileReviewed: true }).approvedProfessional).toBe(true)
    expect(capabilitiesFor({ ...legacy, now: during, profileReviewed: true }).onGrace).toBe(false)
    expect(capabilitiesFor({ ...base, now: during, company: 'Acme', jobTitle: 'Engineer' }).onGrace).toBe(false)
  })

  it('treats an existing professional account as approved, the same way the database does', () => {
    const legacy = capabilitiesFor({ ...base, now: Date.parse('2026-12-27T00:00:00+05:30'), origin: 'professional', company: 'Acme', jobTitle: 'Engineer', acceptsReferrals: true })
    expect(legacy.approvedProfessional).toBe(true)
    expect(legacy.verifiedProfessional).toBe(false)
    expect(legacy.availableForReferrals).toBe(true)
    expect(capabilitiesFor({ ...base, company: 'Acme', jobTitle: 'Engineer' }).approvedProfessional).toBe(false)
    expect(capabilitiesFor({ ...base, professionalVerified: true }).approvedProfessional).toBe(true)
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
