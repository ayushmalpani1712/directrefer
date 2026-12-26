import { describe, it, expect } from 'vitest'
import { forcedThemeFor } from './ThemeRoot'

describe('forcedThemeFor', () => {
  it('leaves every page, the login page included, on the user theme', () => {
    for (const p of ['/', '/login', '/about', '/forgot-password', '/app/dashboard', '/app/dashboard']) {
      expect(forcedThemeFor(p)).toBeUndefined()
    }
  })
})
