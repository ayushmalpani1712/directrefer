import { describe, it, expect } from 'vitest'
import { forcedThemeFor } from './ThemeRoot'

describe('forcedThemeFor', () => {
  it('pins the login page to the dark theme', () => {
    expect(forcedThemeFor('/login')).toBe('dark')
  })

  it('leaves every other page on the user theme', () => {
    for (const p of ['/', '/about', '/forgot-password', '/job-seeker/dashboard', '/professional/dashboard']) {
      expect(forcedThemeFor(p)).toBeUndefined()
    }
  })
})
