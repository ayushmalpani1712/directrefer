import { describe, it, expect } from 'vitest'
import { referralFunnel, barPercent } from './funnel'

describe('referralFunnel', () => {
  it('counts accepted referrals and keeps the rate between 0 and 100', () => {
    const f = referralFunnel([{ status: 'accepted' }, { status: 'pending' }, { status: 'accepted' }, { status: 'rejected' }])
    expect(f).toEqual({ sent: 4, accepted: 2, conversionRate: 50 })
  })
  it('is zero with no referrals', () => {
    expect(referralFunnel([])).toEqual({ sent: 0, accepted: 0, conversionRate: 0 })
  })
})

describe('barPercent', () => {
  it('never draws a bar wider than its track', () => {
    expect(barPercent(79, 1)).toBe(100)
    expect(barPercent(1, 4)).toBe(25)
    expect(barPercent(3, 0)).toBe(0)
  })
})
