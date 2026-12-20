import { describe, expect, it } from 'vitest'
import { biggestGap, smartFillRows } from '@/lib/admin/growthStats'

describe('smartFillRows', () => {
  it('groups the steps of Smart fill by role', () => {
    const rows = smartFillRows([
      { role: 'professional', kind: 'smartfill_open', times: 4 },
      { role: 'professional', kind: 'smartfill_saved', times: 1 },
      { role: 'job_seeker', kind: 'smartfill_open', times: 9 },
      { role: 'job_seeker', kind: 'smartfill_failed', times: 2 },
    ])
    expect(rows).toEqual([
      { role: 'job_seeker', opened: 9, read: 0, saved: 0, failed: 2 },
      { role: 'professional', opened: 4, read: 0, saved: 1, failed: 0 },
    ])
  })
})

describe('biggestGap', () => {
  const base = { registered: 7, has_job: 0, has_skills: 0, open: 6, verified: 0, complete: 0, empty: 7, asked: 5, returned: 2 }
  it('names missing company and job title first', () => {
    expect(biggestGap(base)).toContain('None of the 7 professionals has added a company and job title')
  })
  it('moves on to verification once profiles are complete', () => {
    expect(biggestGap({ ...base, has_job: 7, complete: 5 })).toContain('none is verified')
  })
})
