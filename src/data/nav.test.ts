import { describe, it, expect } from 'vitest'
import { bottomNavFor } from './nav'

const counts = { pendingRequests: 0, unreadMessages: 0 }
const labels = (role: Parameters<typeof bottomNavFor>[0]) => bottomNavFor(role, counts).map((i) => i.short ?? i.label)

describe('phone bottom navigation', () => {
  it('gives every personal account the same five tabs', () => {
    expect(labels('individual')).toEqual(['Home', 'Find', 'Referrals', 'Messages', 'Profile'])
  })

  it('counts requests waiting for the person on the Referrals tab', () => {
    const referrals = bottomNavFor('individual', { ...counts, receivedWaiting: 3 }).find((i) => i.href === '/app/referrals')
    expect(referrals?.badge).toBe(3)
  })

  it('never shows more than five tabs', () => {
    for (const role of ['individual', 'recruiter', 'admin'] as const) {
      expect(bottomNavFor(role, counts).length).toBeLessThanOrEqual(5)
    }
  })
})

describe('candidates tab', () => {
  const zero = { pendingRequests: 0, unreadMessages: 0 }
  it('keeps Profile in the bottom bar for people who cannot view candidates', () => {
    const bar = bottomNavFor('individual', zero).map((i) => i.href)
    expect(bar).toContain('/app/profile')
    expect(bar).not.toContain('/app/talent')
  })
  it('swaps Profile for Candidates only for eligible viewers, still five items', () => {
    const bar = bottomNavFor('individual', zero, { candidates: true }).map((i) => i.href)
    expect(bar).toHaveLength(5)
    expect(bar).toContain('/app/talent')
    expect(bar).not.toContain('/app/profile')
  })
  it('never gives a recruiter or admin the individual Candidates tab', () => {
    expect(bottomNavFor('recruiter', zero, { candidates: true }).map((i) => i.href)).not.toContain('/app/talent')
    expect(bottomNavFor('admin', zero, { candidates: true }).map((i) => i.href)).not.toContain('/app/talent')
  })
})
