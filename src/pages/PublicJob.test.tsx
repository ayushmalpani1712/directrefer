import { describe, expect, it } from 'vitest'
import { postedLabel } from '@/pages/PublicJob'

const NOW = Date.parse('2026-12-20T12:00:00Z')

describe('postedLabel', () => {
  it('says how long ago a job was posted', () => {
    expect(postedLabel('2026-12-20T08:00:00Z', NOW)).toBe('Posted today')
    expect(postedLabel('2026-12-19T08:00:00Z', NOW)).toBe('Posted 1 day ago')
    expect(postedLabel('2026-12-10T12:00:00Z', NOW)).toBe('Posted 10 days ago')
  })
  it('says nothing for a missing, broken or future date', () => {
    expect(postedLabel(null, NOW)).toBe('')
    expect(postedLabel('nonsense', NOW)).toBe('')
    expect(postedLabel('2027-01-01T00:00:00Z', NOW)).toBe('')
  })
})
