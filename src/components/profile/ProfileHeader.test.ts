import { describe, it, expect } from 'vitest'
import { publicProfileLink } from './ProfileHeader'

describe('publicProfileLink', () => {
  it('points at the public job seeker page, not the private edit page', () => {
    expect(publicProfileLink('https://www.directrefer.in', 'abc')).toBe('https://www.directrefer.in/job-seekers/abc')
  })
})
