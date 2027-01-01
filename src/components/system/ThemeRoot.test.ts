import { describe, it, expect } from 'vitest'
import { forcedThemeFor } from './ThemeRoot'

describe('forcedThemeFor', () => {
  it('keeps every page on the one light theme', () => {
    expect(forcedThemeFor()).toBe('light')
  })
})
