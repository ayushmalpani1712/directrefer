import { describe, it, expect } from 'vitest'
import { bottomNavFor } from './nav'

const counts = { pendingRequests: 0, unreadMessages: 0 }
const labels = (role: Parameters<typeof bottomNavFor>[0]) => bottomNavFor(role, counts).map((i) => i.short ?? i.label)

describe('phone bottom navigation', () => {
  it('gives job seekers a Jobs tab', () => {
    expect(labels('student')).toEqual(['Home', 'Find', 'Referrals', 'Jobs', 'Messages'])
  })

  it('gives professionals a Talent tab', () => {
    expect(labels('professional')).toEqual(['Home', 'Requests', 'Messages', 'Talent', 'Profile'])
  })

  it('never shows more than five tabs', () => {
    for (const role of ['student', 'professional', 'recruiter', 'admin'] as const) {
      expect(bottomNavFor(role, counts).length).toBeLessThanOrEqual(5)
    }
  })
})
