import { describe, it, expect, vi } from 'vitest'
vi.mock('@/lib/supabase', () => ({ supabase: {} }))
import { isValidTransition } from './state-history'

describe('isValidTransition for referrals', () => {
  it('agrees with the referral flow, so accepting directly and withdrawing are valid', () => {
    expect(isValidTransition('referral', 'requested', 'accepted')).toBe(true)
    expect(isValidTransition('referral', 'under_review', 'withdrawn')).toBe(true)
    expect(isValidTransition('referral', 'accepted', 'declined')).toBe(false)
    expect(isValidTransition('referral', null, 'requested')).toBe(true)
  })
})
