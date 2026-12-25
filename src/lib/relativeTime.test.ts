import { describe, it, expect } from 'vitest'
import { formatRelativeTime } from '@/lib/relativeTime'

const NOW = new Date('2026-12-26T12:00:00Z').getTime()
const ago = (ms: number) => new Date(NOW - ms).toISOString()
const DAY = 86_400_000

describe('formatRelativeTime', () => {
  it('covers every range without a zero unit', () => {
    expect(formatRelativeTime(ago(5_000), NOW)).toBe('Just now')
    expect(formatRelativeTime(ago(5 * 60_000), NOW)).toBe('5m ago')
    expect(formatRelativeTime(ago(3 * 3_600_000), NOW)).toBe('3h ago')
    expect(formatRelativeTime(ago(DAY), NOW)).toBe('Yesterday')
    expect(formatRelativeTime(ago(5 * DAY), NOW)).toBe('5 days ago')
    expect(formatRelativeTime(ago(10 * DAY), NOW)).toBe('1w ago')
    expect(formatRelativeTime(ago(28 * DAY), NOW)).toBe('4w ago')
    expect(formatRelativeTime(ago(29 * DAY), NOW)).toBe('4w ago')
    expect(formatRelativeTime(ago(45 * DAY), NOW)).toBe('1mo ago')
    expect(formatRelativeTime(ago(400 * DAY), NOW)).toBe('1y ago')
  })

  it('treats a clock that is slightly ahead as just now and a bad date as empty', () => {
    expect(formatRelativeTime(new Date(NOW + 30_000).toISOString(), NOW)).toBe('Just now')
    expect(formatRelativeTime('not a date', NOW)).toBe('')
  })
})
