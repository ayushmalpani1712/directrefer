import { describe, it, expect } from 'vitest'
import { summariseVerification, verificationCopy, formatMonthYear, flagLabel, type VerificationRecord } from '@/lib/verification'

const NOW = new Date('2026-12-20T00:00:00Z')
const rec = (over: Partial<VerificationRecord>): VerificationRecord => ({
  id: 'r1', level: 'work_email', status: 'active', company_domain: 'acme.com', company_name: 'Acme', profile_url: null,
  flags: [], user_note: null, admin_note: null, verified_at: '2026-12-01T00:00:00Z', expires_at: '2027-05-30T00:00:00Z', created_at: '2026-12-01T00:00:00Z', ...over,
})

describe('summariseVerification', () => {
  it('reports nothing when there is no record for the level', () => {
    expect(summariseVerification([rec({ level: 'profile_review' })], 'work_email', NOW).state).toBe('none')
    expect(summariseVerification([], 'work_email', NOW).state).toBe('none')
  })

  it('reports an active verification with the days left', () => {
    const s = summariseVerification([rec({})], 'work_email', NOW)
    expect(s.state).toBe('active')
    expect(s.daysLeft).toBe(161)
  })

  it('reports expiring when 30 days or fewer are left', () => {
    expect(summariseVerification([rec({ expires_at: '2027-01-19T00:00:00Z' })], 'work_email', NOW).state).toBe('expiring')
    expect(summariseVerification([rec({ expires_at: '2027-01-20T00:00:00Z' })], 'work_email', NOW).state).toBe('active')
  })

  it('treats an active record past its end date as expired, even before the nightly job runs', () => {
    expect(summariseVerification([rec({ expires_at: '2026-12-19T00:00:00Z' })], 'work_email', NOW).state).toBe('expired')
  })

  it('prefers an open record over an older closed one', () => {
    const s = summariseVerification([
      rec({ id: 'old', status: 'rejected', created_at: '2026-12-10T00:00:00Z' }),
      rec({ id: 'open', status: 'pending_review', created_at: '2026-12-05T00:00:00Z' }),
    ], 'work_email', NOW)
    expect(s.state).toBe('pending_review')
    expect(s.record?.id).toBe('open')
  })

  it('otherwise reports the newest closed record', () => {
    const s = summariseVerification([
      rec({ id: 'a', status: 'expired', created_at: '2026-06-01T00:00:00Z' }),
      rec({ id: 'b', status: 'rejected', created_at: '2026-12-10T00:00:00Z' }),
    ], 'work_email', NOW)
    expect(s.state).toBe('rejected')
    expect(s.record?.id).toBe('b')
  })
})

describe('verificationCopy', () => {
  it('says what was checked and until when, without claiming more', () => {
    const copy = verificationCopy('work_email', summariseVerification([rec({})], 'work_email', NOW))
    expect(copy.chip).toBe('Verified')
    expect(copy.body).toBe('You entered a code sent to an @acme.com address in Dec 2026. Valid until May 2027.')
    expect(copy.action).toBeNull()
  })

  it('asks to verify again when it is close to the end', () => {
    const copy = verificationCopy('work_email', summariseVerification([rec({ expires_at: '2027-01-05T00:00:00Z' })], 'work_email', NOW))
    expect(copy.chip).toBe('Expires in 16 days')
    expect(copy.action).toBe('Verify again')
  })

  it('shows the reviewer\'s note when more information is needed or it was not approved', () => {
    const needs = verificationCopy('profile_review', summariseVerification([rec({ level: 'profile_review', status: 'needs_info', admin_note: 'Please make your LinkedIn profile public.' })], 'profile_review', NOW))
    expect(needs.chip).toBe('More information needed')
    expect(needs.body).toBe('Please make your LinkedIn profile public.')
    expect(needs.action).toBe('Send reply')
    const rejected = verificationCopy('work_email', summariseVerification([rec({ status: 'rejected', admin_note: 'This address is used by another account.' })], 'work_email', NOW))
    expect(rejected.chip).toBe('Not approved')
    expect(rejected.body).toBe('This address is used by another account.')
    expect(rejected.action).toBe('Try another work email')
  })

  it('explains a review in progress and offers nothing to press', () => {
    const copy = verificationCopy('work_email', summariseVerification([rec({ status: 'pending_review', flags: ['company_mismatch'] })], 'work_email', NOW))
    expect(copy.chip).toBe('With a reviewer')
    expect(copy.action).toBeNull()
  })

  it('never says a profile review confirms the current employer', () => {
    const copy = verificationCopy('profile_review', summariseVerification([rec({ level: 'profile_review', company_domain: null })], 'profile_review', NOW))
    expect(copy.chip).toBe('Reviewed')
    expect(copy.body).toContain('does not confirm your current employer')
  })

  it('has a starting state for each level', () => {
    expect(verificationCopy('work_email', summariseVerification([], 'work_email', NOW)).action).toBe('Verify work email')
    expect(verificationCopy('profile_review', summariseVerification([], 'profile_review', NOW)).action).toBe('Ask for a review')
  })
})

describe('small helpers', () => {
  it('formats a month and year', () => {
    expect(formatMonthYear('2026-12-01T00:00:00Z')).toBe('Dec 2026')
    expect(formatMonthYear(null)).toBe('')
    expect(formatMonthYear('nonsense')).toBe('')
  })

  it('explains review flags in plain words', () => {
    expect(flagLabel('company_mismatch')).toBe('Email domain does not match the profile company')
    expect(flagLabel('duplicate_email')).toBe('Same work email is verified on another account')
    expect(flagLabel('something_new')).toBe('something new')
  })
})
