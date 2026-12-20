import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }))

import { lengthRows, longDuration, timeNotes, timeRows, timeSummary, type TimeSpent } from '@/lib/admin/timeSpent'

const data: TimeSpent = {
  from: '2026-12-14T00:00:00Z',
  first_event: '2026-12-20T10:00:00Z',
  totals: { visits: 19, timed_visits: 6, total_seconds: 1750, median_seconds: 5, average_seconds: 292, longest_seconds: 1621 },
  sign_in: [{ signed_in: true, visits: 5, total_seconds: 129, median_seconds: 5 }, { signed_in: false, visits: 1, total_seconds: 1621, median_seconds: 1621 }],
  roles: [{ role: 'job_seeker', visits: 3, total_seconds: 120, median_seconds: 5 }],
  devices: [{ device: 'desktop', visits: 5, total_seconds: 1746, median_seconds: 5 }],
  lengths: { under_30s: 4, under_2m: 1, under_10m: 0, over_10m: 1 },
  days: [{ day: '2026-12-20', visits: 6, total_seconds: 1750, median_seconds: 5 }],
  pages: [{ path: '/', visits: 5, total_seconds: 1657, average_seconds: 166 }],
}

describe('longDuration', () => {
  it('shows seconds, minutes and hours in plain words', () => {
    expect(longDuration(0)).toBe('-')
    expect(longDuration(45)).toBe('45 sec')
    expect(longDuration(1750)).toBe('29 min 10 sec')
    expect(longDuration(3600)).toBe('1 hr')
    expect(longDuration(5400)).toBe('1 hr 30 min')
  })
})

describe('timeSummary', () => {
  it('says how long people spent and what a typical visit was', () => {
    expect(timeSummary(data.totals, 'the last 7 days')).toBe('In the last 7 days, people spent 29 min 10 sec actively using DirectRefer across 6 visits. A typical visit lasted 5 sec.')
  })
  it('says so when nothing was recorded', () => {
    expect(timeSummary({ ...data.totals, timed_visits: 0 }, 'the last 24 hours')).toBe('No time was recorded in the last 24 hours.')
  })
})

describe('timeNotes', () => {
  it('warns about little data, untimed visits, a skewed average and quick exits', () => {
    const notes = timeNotes(data)
    expect(notes).toHaveLength(4)
    expect(notes[0]).toContain('Only 6 visits have a recorded time')
    expect(notes[1]).toContain('13 of 19 visits have no recorded time')
    expect(notes[2]).toContain('The longest was 27 min 1 sec')
    expect(notes[3]).toBe('67% of timed visits ended in under 30 seconds.')
  })
  it('stays quiet when there is nothing to say', () => {
    expect(timeNotes({ ...data, totals: { ...data.totals, timed_visits: 0 } })).toEqual([])
    const calm: TimeSpent = { ...data, totals: { visits: 40, timed_visits: 40, total_seconds: 4000, median_seconds: 90, average_seconds: 100, longest_seconds: 300 }, lengths: { under_30s: 5, under_2m: 25, under_10m: 10, over_10m: 0 } }
    expect(timeNotes(calm)).toEqual([])
  })
})

describe('lengthRows and timeRows', () => {
  it('keeps every timed visit in exactly one length row', () => {
    expect(lengthRows(data.lengths).reduce((sum, r) => sum + r.value, 0)).toBe(data.totals.timed_visits)
  })
  it('builds a spreadsheet with plain labels', () => {
    const rows = timeRows(data)
    expect(rows[0]).toEqual(['Visits with a recorded time', 6])
    expect(rows).toContainEqual(['Signed in', 5, 129, 5])
    expect(rows).toContainEqual(['Job seekers', 3, 120, 5])
    expect(rows).toContainEqual(['Home page', 5, 1657, 166])
  })
})
