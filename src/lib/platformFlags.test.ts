import { describe, it, expect } from 'vitest'
import { parseFlags, actionBlocked } from './platformFlags'

describe('parseFlags', () => {
  it('defaults to everything on and no maintenance when settings are missing', () => {
    expect(parseFlags({})).toEqual({ maintenance: false, maintenanceMessage: '', referralRequests: true, jobPostings: true, messaging: true })
  })
  it('reads booleans and string booleans', () => {
    const f = parseFlags({ maintenance_mode: 'true', messaging_enabled: false, referral_requests_enabled: 'false', job_postings_enabled: true, maintenance_message: 'Back soon' })
    expect(f).toEqual({ maintenance: true, maintenanceMessage: 'Back soon', referralRequests: false, jobPostings: true, messaging: false })
  })
})

describe('actionBlocked', () => {
  const off = parseFlags({ messaging_enabled: false })
  it('blocks a switched-off action for regular users', () => expect(actionBlocked(off, 'messaging', 'student')).toBe(true))
  it('never blocks admins', () => expect(actionBlocked(off, 'messaging', 'admin')).toBe(false))
  it('allows actions that are on', () => expect(actionBlocked(off, 'jobPostings', 'recruiter')).toBe(false))
})
