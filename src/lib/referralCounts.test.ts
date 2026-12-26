import { describe, expect, it } from 'vitest'
import { receivedCounts, sentCounts } from './referralCounts'
import type { ReferralStatus } from '@/data/constants'

const row = (requesterId: string, professionalId: string, status: ReferralStatus) => ({ requesterId, professionalId, status })
const rows = [
  row('me', 'p1', 'requested'), row('me', 'p1', 'under_review'), row('me', 'p2', 'accepted'),
  row('me', 'p2', 'referral_submitted'), row('me', 'p3', 'application_submitted'), row('me', 'p3', 'closed'),
  row('me', 'p3', 'declined'), row('x', 'me', 'referral_submitted'), row('x', 'me', 'requested'),
]

describe('referral counts', () => {
  it('counts what I sent', () => {
    expect(sentCounts(rows, 'me')).toEqual({ sent: 7, waiting: 2, accepted: 1, referred: 3 })
  })
  it('counts what was sent to me', () => {
    expect(receivedCounts(rows, 'me')).toEqual({ received: 2, waiting: 1, accepted: 0, referred: 1 })
  })
  it('is all zero without a user', () => {
    expect(sentCounts(rows, undefined).sent).toBe(0)
    expect(receivedCounts(rows, undefined).received).toBe(0)
  })
})
