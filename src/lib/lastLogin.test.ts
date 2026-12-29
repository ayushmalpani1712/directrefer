import { beforeEach, describe, expect, it } from 'vitest'
import { forgetLastLogin, maskEmail, readLastLogin, rememberLoginIdentity, rememberLoginMethod } from './lastLogin'

describe('lastLogin', () => {
  beforeEach(() => window.localStorage.clear())

  it('hides most of the email', () => {
    expect(maskEmail('aarav.k@example.com')).toBe('a•••k@example.com')
    expect(maskEmail('ab@example.com')).toBe('a@example.com')
    expect(maskEmail('nonsense')).toBe('')
  })

  it('remembers the method, then the first name and masked email', () => {
    expect(readLastLogin()).toBeNull()
    rememberLoginIdentity('Aarav Kumar', 'aarav.k@example.com')
    expect(readLastLogin()).toBeNull()
    rememberLoginMethod('google')
    rememberLoginIdentity('Aarav Kumar', 'aarav.k@example.com')
    expect(readLastLogin()).toEqual({ method: 'google', name: 'Aarav', email: 'a•••k@example.com' })
    expect(window.localStorage.getItem('dr_last_login')).not.toContain('aarav.k@')
  })

  it('ignores broken or unknown saved values', () => {
    window.localStorage.setItem('dr_last_login', '{"method":"carrier-pigeon"}')
    expect(readLastLogin()).toBeNull()
    window.localStorage.setItem('dr_last_login', 'not json')
    expect(readLastLogin()).toBeNull()
  })

  it('forgets on request', () => {
    rememberLoginMethod('linkedin')
    forgetLastLogin()
    expect(readLastLogin()).toBeNull()
  })
})
