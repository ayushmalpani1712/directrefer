import { describe, it, expect } from 'vitest'
import { FEATURES, isFeatureEnabled } from '@/config/features'

describe('feature flags', () => {
  it('ships every flag OFF by default (zero-cost default)', () => {
    expect(FEATURES).toEqual({
      aiParsing: false,
      videoScreening: false,
      aiScreeningScore: false,
      advancedAnalytics: false,
      priorityListing: false,
    })
  })

  it('isFeatureEnabled returns false for every flag', () => {
    for (const key of Object.keys(FEATURES) as (keyof typeof FEATURES)[]) {
      expect(isFeatureEnabled(key)).toBe(false)
    }
  })

  it('FLAGS object is frozen', () => {
    expect(Object.isFrozen(FEATURES)).toBe(true)
  })
})
