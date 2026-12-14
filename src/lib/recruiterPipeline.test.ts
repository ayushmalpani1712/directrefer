import { describe, it, expect } from 'vitest'
import { pipelineCounts, weeklyApplications } from './recruiterPipeline'

const app = (status: string, submitted_at = '2026-12-01T10:00:00Z') => ({ status, submitted_at })

describe('pipelineCounts', () => {
  it('counts each application at every stage it has reached', () => {
    const res = pipelineCounts([app('submitted'), app('screening'), app('interview'), app('offered'), app('accepted'), app('rejected'), app('withdrawn')])
    expect(res).toEqual([
      { stage: 'Applied', value: 7 },
      { stage: 'Screened', value: 4 },
      { stage: 'Interview', value: 3 },
      { stage: 'Offer', value: 2 },
      { stage: 'Hired', value: 1 },
    ])
  })

  it('is all zeros for no applications', () => {
    expect(pipelineCounts([]).every((s) => s.value === 0)).toBe(true)
  })
})

describe('weeklyApplications', () => {
  it('buckets applications and hires into week slots', () => {
    const slots = [new Date('2026-11-23T00:00:00Z'), new Date('2026-11-30T00:00:00Z')]
    const rows = [app('submitted', '2026-11-24T09:00:00Z'), app('accepted', '2026-12-01T09:00:00Z'), app('offered', '2026-12-02T09:00:00Z'), app('submitted', '2026-10-01T00:00:00Z')]
    const res = weeklyApplications(rows, slots, (d) => d.toISOString().slice(5, 10))
    expect(res).toEqual([
      { label: '11-23', applications: 1, hires: 0 },
      { label: '11-30', applications: 2, hires: 1 },
    ])
  })
})
