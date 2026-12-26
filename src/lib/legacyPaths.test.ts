import { describe, it, expect } from 'vitest'
import { legacyToAppPath } from '@/lib/legacyPaths'

describe('legacyToAppPath', () => {
  it('sends old job seeker and professional pages to the single workspace', () => {
    expect(legacyToAppPath('/job-seeker')).toBe('/app/dashboard')
    expect(legacyToAppPath('/professional/')).toBe('/app/dashboard')
    expect(legacyToAppPath('/job-seeker/dashboard')).toBe('/app/dashboard')
    expect(legacyToAppPath('/job-seeker/request-referral/abc')).toBe('/app/request-referral/abc')
    expect(legacyToAppPath('/professional/messages')).toBe('/app/messages')
  })

  it('keeps sent and received requests apart', () => {
    expect(legacyToAppPath('/job-seeker/referrals')).toBe('/app/referrals')
    expect(legacyToAppPath('/professional/referrals')).toBe('/app/requests')
  })

  it('leaves public profiles and other paths alone', () => {
    expect(legacyToAppPath('/professionals/someone')).toBeNull()
    expect(legacyToAppPath('/job-seekers/someone')).toBeNull()
    expect(legacyToAppPath('/recruiter/jobs')).toBeNull()
    expect(legacyToAppPath('/app/profile')).toBeNull()
  })
})
