import { describe, it, expect, beforeEach } from 'vitest'
import { hasCookieConsent, hasCookieDecision, setCookieConsent } from './cookie-consent'

describe('cookie consent', () => {
  beforeEach(() => localStorage.clear())

  it('has no decision before the user chooses', () => {
    expect(hasCookieDecision()).toBe(false)
    expect(hasCookieConsent()).toBe(false)
  })

  it('remembers a rejection as a decision without granting consent', () => {
    setCookieConsent(false)
    expect(hasCookieDecision()).toBe(true)
    expect(hasCookieConsent()).toBe(false)
  })

  it('remembers acceptance', () => {
    setCookieConsent(true)
    expect(hasCookieDecision()).toBe(true)
    expect(hasCookieConsent()).toBe(true)
  })
})
