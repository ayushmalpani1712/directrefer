import { describe, it, expect } from 'vitest'
import { searchJobs } from './jobSearch'

const NOW = new Date('2026-12-15T00:00:00Z').getTime()
const j = (id: string, o: Record<string, unknown> = {}) => ({ id, title: id, location: '', type: 'Full-time', stage: 'Active', postedDaysAgo: 1, expires_at: undefined as string | undefined, ...o })
const base = { q: '', type: 'all', saved: false, sort: 'newest' }

describe('searchJobs', () => {
  it('keeps only active, unexpired jobs', () => {
    const list = [j('a'), j('b', { stage: 'Paused' }), j('c', { expires_at: '2026-12-01T00:00:00Z' }), j('d', { expires_at: '2026-12-30T00:00:00Z' })]
    expect(searchJobs(list, base, { now: NOW }).map((x) => x.id)).toEqual(['a', 'd'])
  })

  it('matches text against title, location and company name', () => {
    const list = [j('Designer', { location: 'Pune' }), j('Engineer', { recruiterId: 'r1' })]
    const companies = { r1: 'Globex' }
    expect(searchJobs(list, { ...base, q: 'pune' }, { now: NOW }).map((x) => x.id)).toEqual(['Designer'])
    expect(searchJobs(list, { ...base, q: 'globex' }, { now: NOW, companies }).map((x) => x.id)).toEqual(['Engineer'])
  })

  it('filters by type case-insensitively and by saved', () => {
    const list = [j('a', { type: 'Contract' }), j('b')]
    expect(searchJobs(list, { ...base, type: 'contract' }, { now: NOW }).map((x) => x.id)).toEqual(['a'])
    expect(searchJobs(list, { ...base, saved: true }, { now: NOW, saved: new Set(['b']) }).map((x) => x.id)).toEqual(['b'])
  })

  it('sorts newest first, or closing soonest with no-deadline jobs last', () => {
    const list = [j('old', { postedDaysAgo: 9 }), j('new', { postedDaysAgo: 0 }), j('soon', { postedDaysAgo: 5, expires_at: '2026-12-17T00:00:00Z' })]
    expect(searchJobs(list, base, { now: NOW }).map((x) => x.id)).toEqual(['new', 'soon', 'old'])
    expect(searchJobs(list, { ...base, sort: 'closing' }, { now: NOW }).map((x) => x.id)).toEqual(['soon', 'new', 'old'])
  })
})
