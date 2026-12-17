import { describe, it, expect } from 'vitest'
import { dateGroup } from './notificationGroups'
import { formatRelativeTime } from './db'

const ago = (ms: number) => formatRelativeTime(new Date(Date.now() - ms).toISOString())
const MIN = 60_000, HOUR = 3_600_000, DAY = 86_400_000

describe('dateGroup', () => {
  it('puts anything under a day old in Today', () => {
    expect(dateGroup(ago(10_000))).toBe('Today')
    expect(dateGroup(ago(5 * MIN))).toBe('Today')
    expect(dateGroup(ago(3 * HOUR))).toBe('Today')
  })

  it('groups yesterday, this week and earlier', () => {
    expect(dateGroup(ago(DAY + HOUR))).toBe('Yesterday')
    expect(dateGroup(ago(4 * DAY))).toBe('This Week')
    expect(dateGroup(ago(10 * DAY))).toBe('Earlier')
    expect(dateGroup(ago(60 * DAY))).toBe('Earlier')
  })
})
