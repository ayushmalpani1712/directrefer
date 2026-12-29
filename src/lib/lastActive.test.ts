import { describe, expect, it } from 'vitest'
import { activeBucket, activeLabel, activeRank, daysSinceActive } from '@/lib/lastActive'

const NOW = new Date('2026-12-30T12:00:00Z').getTime()

describe('last active', () => {
  it('counts whole days since the person last opened the app', () => {
    expect(daysSinceActive('2026-12-30T08:00:00Z', NOW)).toBe(0)
    expect(daysSinceActive('2026-12-23T12:00:00Z', NOW)).toBe(7)
    expect(daysSinceActive(null, NOW)).toBeNull()
    expect(daysSinceActive('not a date', NOW)).toBeNull()
    expect(daysSinceActive('2027-01-05T00:00:00Z', NOW)).toBe(0)
  })

  it('groups people into week, month and older', () => {
    expect(activeBucket(0)).toBe('week')
    expect(activeBucket(7)).toBe('week')
    expect(activeBucket(8)).toBe('month')
    expect(activeBucket(30)).toBe('month')
    expect(activeBucket(31)).toBe('older')
    expect(activeBucket(null)).toBe('unknown')
  })

  it('says it in plain words and stays silent when unknown', () => {
    expect(activeLabel(0)).toBe('Active today')
    expect(activeLabel(3)).toBe('Active this week')
    expect(activeLabel(20)).toBe('Active this month')
    expect(activeLabel(120)).toBe('Not active lately')
    expect(activeLabel(null)).toBeNull()
  })

  it('ranks recent people above unknown, and unknown above long-gone', () => {
    expect(activeRank(2)).toBeGreaterThan(activeRank(20))
    expect(activeRank(20)).toBeGreaterThan(activeRank(null))
    expect(activeRank(null)).toBeGreaterThan(activeRank(200))
  })
})
