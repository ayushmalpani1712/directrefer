import { describe, it, expect } from 'vitest'
import { installEligible, iosInstallMode, SNOOZE_MS } from './install'

const now = 1_800_000_000_000
const base = { signedIn: true, visits: 2, snoozedUntil: 0, standalone: false, installed: false, now }

describe('installEligible', () => {
  it('shows on a signed-in second visit', () => {
    expect(installEligible(base)).toBe(true)
  })
  it('waits for the second visit and for sign-in', () => {
    expect(installEligible({ ...base, visits: 1 })).toBe(false)
    expect(installEligible({ ...base, signedIn: false })).toBe(false)
  })
  it('stays quiet for 14 days after “Not now”', () => {
    expect(SNOOZE_MS).toBe(14 * 86_400_000)
    expect(installEligible({ ...base, snoozedUntil: now + 1 })).toBe(false)
    expect(installEligible({ ...base, snoozedUntil: now - 1 })).toBe(true)
  })
  it('never shows once installed or running as the app', () => {
    expect(installEligible({ ...base, installed: true })).toBe(false)
    expect(installEligible({ ...base, standalone: true })).toBe(false)
  })
})

describe('iosInstallMode', () => {
  const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
  it('gives steps in iOS Safari only', () => {
    expect(iosInstallMode(safari)).toBe('safari')
    expect(iosInstallMode(safari.replace('Version/17.4', 'CriOS/124.0'))).toBe('other-browser')
    expect(iosInstallMode('Mozilla/5.0 (Linux; Android 14) Chrome/124 Mobile')).toBe('not-ios')
  })
})
