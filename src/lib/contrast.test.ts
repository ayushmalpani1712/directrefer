import { describe, it, expect } from 'vitest'
import { contrastRatio, readableInk } from './contrast'
import { AVATAR_COLORS } from '@/data/constants'

describe('contrastRatio', () => {
  it('matches the WCAG formula', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 1)
  })
})

describe('readableInk', () => {
  it('gives every avatar colour initials with AA contrast', () => {
    for (const bg of AVATAR_COLORS) {
      expect(contrastRatio(readableInk(bg), bg), bg).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps light initials on dark colours', () => {
    expect(readableInk('#1e293b')).toBe('#F2F2F5')
  })

  it('falls back to light initials for colours it cannot read', () => {
    expect(readableInk('linear-gradient(red, blue)')).toBe('#F2F2F5')
  })
})
