import { describe, it, expect, beforeEach } from 'vitest'
import { captureInstallPrompt } from './install'
import { setCookieConsent } from './cookie-consent'

beforeEach(() => { localStorage.clear(); sessionStorage.clear() })

describe('visit counter waits for consent', () => {
  it('does not count a visit before the visitor accepts', () => {
    captureInstallPrompt()
    expect(localStorage.getItem('dr_visits')).toBeNull()
    setCookieConsent(false)
    captureInstallPrompt()
    expect(localStorage.getItem('dr_visits')).toBeNull()
  })
  it('counts a visit after Accept', () => {
    setCookieConsent(true)
    captureInstallPrompt()
    expect(localStorage.getItem('dr_visits')).toBe('1')
  })
})
