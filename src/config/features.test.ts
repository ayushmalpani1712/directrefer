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

import { isHiddenPath } from '@/config/features'

describe('hidden pages', () => {
  it('hides the activity feed for every role, because Notifications already shows the same things', () => {
    for (const role of ['student', 'professional', 'recruiter', 'admin']) {
      expect(isHiddenPath('/activity', role)).toBe(true)
    }
    expect(isHiddenPath('/job-seeker/activity', 'student')).toBe(true)
    expect(isHiddenPath('/professional/activity', 'professional')).toBe(true)
    expect(isHiddenPath('/recruiter/activity', 'recruiter')).toBe(true)
  })

  it('hides job alerts', () => {
    expect(isHiddenPath('/job-seeker/job-alerts', 'student')).toBe(true)
  })

  it('keeps the pages that stay', () => {
    expect(isHiddenPath('/job-seeker/notifications', 'student')).toBe(false)
    expect(isHiddenPath('/job-seeker/browse-jobs', 'student')).toBe(false)
    expect(isHiddenPath('/job-seeker/bookmarks', 'student')).toBe(false)
    expect(isHiddenPath('/professional/talent', 'professional')).toBe(false)
    expect(isHiddenPath('/recruiter/jobs', 'recruiter')).toBe(false)
  })
})
