import { describe, it, expect } from 'vitest'
import { isProfessionalVerified, replyHours, slotsLeft, canTakeRequest, showMatchPill } from './professionalRules'
import { calculateReputationScore, type Professional } from '@/data/constants'

describe('isProfessionalVerified', () => {
  it('counts only a verified work email', () => {
    expect(isProfessionalVerified({ work_email_verified: true })).toBe(true)
  })
  it('does not count the older flags, which were never backed by a check', () => {
    expect(isProfessionalVerified({ verified: true })).toBe(false)
    expect(isProfessionalVerified({ professional_verified: true })).toBe(false)
    expect(isProfessionalVerified({ verified: true, professional_verified: true, work_email_verified: false })).toBe(false)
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

describe('referral slots', () => {
  it('never shows a negative number of slots', () => {
    expect(slotsLeft({ maxPerMonth: 3, usedThisMonth: 5 })).toBe(0)
    expect(slotsLeft({ maxPerMonth: 5, usedThisMonth: 2 })).toBe(3)
  })

  it('takes requests only when open and with a slot left', () => {
    expect(canTakeRequest({ openForReferrals: true, maxPerMonth: 5, usedThisMonth: 2 })).toBe(true)
    expect(canTakeRequest({ openForReferrals: true, maxPerMonth: 5, usedThisMonth: 5 })).toBe(false)
    expect(canTakeRequest({ openForReferrals: false, maxPerMonth: 5, usedThisMonth: 0 })).toBe(false)
  })
})

describe('showMatchPill', () => {
  it('shows a match only when it is strong enough to mean something', () => {
    expect(showMatchPill({ match_score: 72, confidence: 'high' })).toBe(true)
    expect(showMatchPill({ match_score: 50, confidence: 'medium' })).toBe(true)
  })
  it('hides a low match, a zero score and missing data', () => {
    expect(showMatchPill({ match_score: 32, confidence: 'low' })).toBe(false)
    expect(showMatchPill({ match_score: 0, confidence: 'medium' })).toBe(false)
    expect(showMatchPill(null)).toBe(false)
    expect(showMatchPill(undefined)).toBe(false)
  })
})
