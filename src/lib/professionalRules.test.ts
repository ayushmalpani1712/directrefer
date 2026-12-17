import { describe, it, expect } from 'vitest'
import { isProfessionalVerified, replyHours } from './professionalRules'
import { calculateReputationScore, type Professional } from '@/data/constants'

describe('isProfessionalVerified', () => {
  it('counts any one of the three checks', () => {
    expect(isProfessionalVerified({ verified: true })).toBe(true)
    expect(isProfessionalVerified({ professional_verified: true })).toBe(true)
    expect(isProfessionalVerified({ work_email_verified: true })).toBe(true)
  })
  it('is false when none pass or the data is missing', () => {
    expect(isProfessionalVerified({ verified: false, professional_verified: null, work_email_verified: false })).toBe(false)
    expect(isProfessionalVerified(null)).toBe(false)
  })
})

describe('replyHours', () => {
  it('keeps real reply times and treats missing data as unknown (null), never a made-up figure', () => {
    expect(replyHours(6.5)).toBe(6.5)
    expect(replyHours('3')).toBe(3)
    expect(replyHours(0)).toBe(0)
    expect(replyHours(null)).toBeNull()
    expect(replyHours(undefined)).toBeNull()
    expect(replyHours('abc')).toBeNull()
    expect(replyHours(-2)).toBeNull()
  })
})

const base: Professional = {
  id: 'p', name: 'A', designation: '', company: '', industry: '', location: '', yearsExp: 0, skills: [],
  responseRate: 0, avgReplyHours: 0, referralsCompleted: 0, rating: 0, reviews: 0, verified: false,
  openForReferrals: false, isOpenToWork: false, maxPerMonth: 5, usedThisMonth: 0, successRate: 0, followers: 0,
  joinedDaysAgo: 0, activityScore: 0, referralPolicy: '', openPositions: [], bio: '', badges: [], gradient: '',
  phone: '', whatsapp: '', email: '', hiringTimeline: [], referralDuration: '', linkedinUrl: '', githubUrl: '',
}

describe('reply-speed badges', () => {
  it('does not award speed badges or bonus when there is no reply data yet', () => {
    const r = calculateReputationScore({ ...base, avgReplyHours: null, responseRate: 95 })
    expect(r.badges).not.toContain('fast_track')
    expect(r.badges).not.toContain('quick_responder')
    expect(r.breakdown.responseReliability).toBe(19)
  })
  it('still awards them for real fast replies', () => {
    const r = calculateReputationScore({ ...base, avgReplyHours: 2, responseRate: 95 })
    expect(r.badges).toContain('fast_track')
    expect(r.badges).toContain('quick_responder')
  })
})
