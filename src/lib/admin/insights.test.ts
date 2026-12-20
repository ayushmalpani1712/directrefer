import { describe, it, expect } from 'vitest'
import { attention, professionalSteps, replyTime, seekerSteps, toCsv, weakestStep, type Insights } from '@/lib/admin/insights'

const base: Insights = {
  generated_at: '2026-12-21T00:00:00Z',
  days: 7,
  from: '2026-12-14T00:00:00Z',
  summary: { now: { signups: 4, requests: 3, answered: 1, accepted: 1 }, before: { signups: 2, requests: 0, answered: 0, accepted: 0 } },
  signup_days: [],
  people: { total: 42, active_7: 9, active_30: 20, came_back: 8, quiet_30: 21, roles: [] },
  job_seekers: { registered: 33, started: 16, has_resume: 13, complete: 5, asked: 6, accepted: 2, referred: 0 },
  professionals: { registered: 7, has_job: 0, complete: 0, open: 6, verified: 0, asked: 5, answered: 1, accepted: 1, referred: 0 },
  referrals: { total: 14, waiting: 5, accepted: 2, declined: 0, expired: 7, referred: 0, replied: 2, reply_hours: 32.4 },
  referral_weeks: [],
  shares: [],
}

describe('insights steps', () => {
  it('lists job seeker steps from sign-up to referred', () => {
    const steps = seekerSteps(base.job_seekers)
    expect(steps[0]).toEqual({ label: 'Signed up', value: 33 })
    expect(steps.at(-1)).toEqual({ label: 'Was referred', value: 0 })
  })

  it('lists professional steps from sign-up to submitted referral', () => {
    const steps = professionalSteps(base.professionals)
    expect(steps).toHaveLength(9)
    expect(steps[1]).toEqual({ label: 'Added company and job title', value: 0 })
  })

  it('finds the first step with the fewest people', () => {
    expect(weakestStep(professionalSteps(base.professionals))?.label).toBe('Added company and job title')
  })

  it('returns nothing when nobody signed up or nobody dropped', () => {
    expect(weakestStep([{ label: 'Signed up', value: 0 }, { label: 'Next', value: 0 }])).toBeNull()
    expect(weakestStep([{ label: 'Signed up', value: 3 }, { label: 'Next', value: 3 }])).toBeNull()
  })
})

describe('replyTime', () => {
  it('uses hours under two days and days after', () => {
    expect(replyTime(null)).toBe('-')
    expect(replyTime(0.4)).toBe('Under an hour')
    expect(replyTime(32.4)).toBe('32 hours')
    expect(replyTime(96)).toBe('4 days')
  })
})

describe('attention', () => {
  it('names waiting and expired requests and the empty professional profiles', () => {
    const lines = attention(base)
    expect(lines[0]).toBe('5 referral requests are still waiting for a reply from a professional.')
    expect(lines.some((l) => l.startsWith('7 of 14 referral requests ran out of time'))).toBe(true)
    expect(lines.some((l) => l.startsWith('None of the 7 professionals'))).toBe(true)
    expect(lines.some((l) => l.includes('The other 27 signed up but never asked'))).toBe(true)
  })

  it('says nothing when there is nothing to report', () => {
    const quiet: Insights = {
      ...base,
      people: { ...base.people, quiet_30: 0 },
      job_seekers: { registered: 0, started: 0, has_resume: 0, complete: 0, asked: 0, accepted: 0, referred: 0 },
      professionals: { registered: 0, has_job: 0, complete: 0, open: 0, verified: 0, asked: 0, answered: 0, accepted: 0, referred: 0 },
      referrals: { total: 0, waiting: 0, accepted: 0, declined: 0, expired: 0, referred: 0, replied: 0, reply_hours: null },
    }
    expect(attention(quiet)).toEqual([])
  })
})

describe('toCsv', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(toCsv([['a', 'b,c'], ['say "hi"', 'x\ny']])).toBe('a,"b,c"\r\n"say ""hi""","x\ny"')
  })

  it('keeps numbers and blanks, and defuses text a spreadsheet would run as a formula', () => {
    expect(toCsv([['n', 5, null, undefined], ['=SUM(A1)', -3]])).toBe("n,5,,\r\n'=SUM(A1),-3")
  })
})
