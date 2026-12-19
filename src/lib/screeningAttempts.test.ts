import { describe, it, expect } from 'vitest'
import { groupScreeningAttempts, bestSubmissionScore } from '@/lib/screeningAttempts'

const row = (id: string, created_at: string, extra: Partial<{ score: number | null; passed: boolean | null; reviewed_at: string | null }> = {}) => ({
  id, created_at, score: null, max_score: null, passed: null, reviewed_at: null, ...extra,
})

describe('groupScreeningAttempts', () => {
  it('counts the rows saved by one submission as one attempt', () => {
    const subs = groupScreeningAttempts([
      row('a', '2026-12-13T08:01:17.100Z'),
      row('b', '2026-12-13T08:01:18.400Z'),
      row('c', '2026-12-13T08:01:20.900Z'),
    ])
    expect(subs).toHaveLength(1)
    expect(subs[0].attempt_number).toBe(1)
    expect(subs[0].rows).toHaveLength(3)
  })

  it('counts submissions made days apart as separate attempts, newest first', () => {
    const subs = groupScreeningAttempts([
      row('old1', '2026-12-01T10:00:00Z'),
      row('old2', '2026-12-01T10:00:01Z'),
      row('new1', '2026-12-13T08:01:17Z'),
      row('new2', '2026-12-13T08:01:18Z'),
    ])
    expect(subs.map(s => s.attempt_number)).toEqual([2, 1])
    expect(subs[0].created_at).toBe('2026-12-13T08:01:18Z')
    expect(subs[1].rows.map(r => r.id).sort()).toEqual(['old1', 'old2'])
  })

  it('marks a submission nobody has scored as not reviewed, with no score', () => {
    const [s] = groupScreeningAttempts([row('a', '2026-12-13T08:01:17Z'), row('b', '2026-12-13T08:01:18Z')])
    expect(s.reviewed).toBe(false)
    expect(s.score).toBeNull()
    expect(s.passed).toBe(false)
  })

  it('takes the score and result from the row the reviewer scored', () => {
    const [s] = groupScreeningAttempts([
      row('a', '2026-12-13T08:01:17Z'),
      row('b', '2026-12-13T08:01:18Z', { score: 72, passed: true, reviewed_at: '2026-12-14T09:00:00Z' }),
    ])
    expect(s.reviewed).toBe(true)
    expect(s.score).toBe(72)
    expect(s.passed).toBe(true)
  })

  it('reads scores the database sends as text', () => {
    const [s] = groupScreeningAttempts([row('a', '2026-12-13T08:01:17Z', { score: '65.00' as unknown as number, passed: false, reviewed_at: '2026-12-14T09:00:00Z' })])
    expect(s.score).toBe(65)
  })

  it('returns an empty list for no rows', () => {
    expect(groupScreeningAttempts([])).toEqual([])
  })
})

describe('bestSubmissionScore', () => {
  it('is the highest reviewed score', () => {
    const subs = groupScreeningAttempts([
      row('a', '2026-12-01T10:00:00Z', { score: 40, passed: false, reviewed_at: '2026-12-02T00:00:00Z' }),
      row('b', '2026-12-13T10:00:00Z', { score: 72, passed: true, reviewed_at: '2026-12-14T00:00:00Z' }),
    ])
    expect(bestSubmissionScore(subs)).toBe(72)
  })

  it('is nothing when no submission has been scored', () => {
    expect(bestSubmissionScore(groupScreeningAttempts([row('a', '2026-12-13T08:01:17Z')]))).toBeNull()
  })
})
