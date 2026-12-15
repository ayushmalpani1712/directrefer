import { describe, it, expect } from 'vitest'
import { studentReferralStats } from './studentStats'

const row = (status: string, pipeline_stage: string | null = null) => ({ status, pipeline_stage })

describe('studentReferralStats', () => {
  it('counts accepted referrals as a number, not a percentage', () => {
    const s = studentReferralStats([row('accepted', 'accepted'), row('accepted', 'accepted'), row('accepted', 'accepted'), row('accepted', 'accepted')])
    expect(s.total).toBe(4)
    expect(s.accepted).toBe(4)
    expect(s.acceptRate).toBe(100)
  })

  it('uses the app status names for waiting and declined', () => {
    const s = studentReferralStats([row('requested'), row('under_review', 'under_review'), row('declined'), row('withdrawn')])
    expect(s.waiting).toBe(2)
    expect(s.declined).toBe(1)
    expect(s.inReview).toBe(1)
    expect(s.accepted).toBe(0)
  })

  it('treats a referral that moved past acceptance as accepted', () => {
    const s = studentReferralStats([row('referral_submitted', 'referral_submitted'), row('application_submitted', 'application_submitted'), row('requested')])
    expect(s.accepted).toBe(2)
    expect(s.acceptRate).toBe(67)
  })

  it('puts referrals without a stage in the Requested stage', () => {
    const s = studentReferralStats([row('requested', null), row('accepted', 'accepted')])
    expect(s.pipeline.find((p) => p.key === 'requested')?.count).toBe(1)
    expect(s.pipeline.find((p) => p.key === 'accepted')?.count).toBe(1)
    expect(s.pipeline.reduce((a, p) => a + p.count, 0)).toBe(2)
  })

  it('returns zero rates when there are no referrals', () => {
    expect(studentReferralStats([])).toMatchObject({ total: 0, acceptRate: 0, reviewRate: 0 })
  })
})
