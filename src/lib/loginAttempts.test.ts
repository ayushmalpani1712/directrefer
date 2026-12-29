import { beforeEach, describe, expect, it } from 'vitest'
import { LOCKOUT_MS, clearLoginAttempts, formatTimeRemaining, getLoginAttempts, lockoutRemaining, recordFailedLogin } from './loginAttempts'

describe('loginAttempts', () => {
  beforeEach(() => localStorage.clear())

  it('locks an email after five wrong passwords for fifteen minutes', () => {
    const now = 1_000_000
    for (let i = 1; i <= 4; i += 1) expect(recordFailedLogin('A@x.com', now)).toEqual({ count: i, locked: false })
    expect(recordFailedLogin('a@x.com', now)).toEqual({ count: 5, locked: true })
    expect(getLoginAttempts('a@X.com').lockedUntil).toBe(now + LOCKOUT_MS)
    expect(lockoutRemaining(now + LOCKOUT_MS, now + 60_000)).toBe(LOCKOUT_MS - 60_000)
  })

  it('keeps emails apart and clears on success', () => {
    recordFailedLogin('a@x.com')
    expect(getLoginAttempts('b@x.com').count).toBe(0)
    clearLoginAttempts('a@x.com')
    expect(getLoginAttempts('a@x.com')).toEqual({ count: 0, lockedUntil: 0 })
  })

  it('formats the wait', () => {
    expect(formatTimeRemaining(61_000)).toBe('1m 1s')
    expect(formatTimeRemaining(9_000)).toBe('9s')
    expect(lockoutRemaining(5, 10)).toBe(0)
  })
})
