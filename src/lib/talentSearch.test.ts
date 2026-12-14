import { describe, it, expect } from 'vitest'
import { searchTalent } from './talentSearch'

const c = (id: string, o: Record<string, unknown> = {}) => ({ id, name: id, role: '', location: '', skills: [] as string[], source: 'Open to work', exp: 0, profileRole: 'job-seeker', matchScore: 0, ...o })
const base = { q: '', source: 'all', min: '0', sort: 'match' }

describe('searchTalent', () => {
  it('shows professionals only job seekers', () => {
    const list = [c('a'), c('b', { profileRole: 'professional' })]
    expect(searchTalent(list, base, 'professional').map((x) => x.id)).toEqual(['a'])
    expect(searchTalent(list, base, 'recruiter').map((x) => x.id)).toEqual(['a', 'b'])
  })

  it('applies source, minimum match and text filters', () => {
    const list = [c('a', { source: 'Referral', matchScore: 70, skills: ['Go'] }), c('b', { matchScore: 30 }), c('c', { source: 'Referral', matchScore: 10 })]
    expect(searchTalent(list, { ...base, source: 'Referral', min: '40' }, 'recruiter').map((x) => x.id)).toEqual(['a'])
    expect(searchTalent(list, { ...base, q: 'go' }, 'recruiter').map((x) => x.id)).toEqual(['a'])
  })

  it('sorts by match, experience or name without mutating input', () => {
    const list = [c('b', { exp: 1, matchScore: 90 }), c('a', { exp: 5, matchScore: 10 })]
    expect(searchTalent(list, { ...base, sort: 'experience' }, 'recruiter').map((x) => x.id)).toEqual(['a', 'b'])
    expect(searchTalent(list, { ...base, sort: 'name' }, 'recruiter').map((x) => x.id)).toEqual(['a', 'b'])
    expect(searchTalent(list, base, 'recruiter').map((x) => x.id)).toEqual(['b', 'a'])
    expect(list.map((x) => x.id)).toEqual(['b', 'a'])
  })
})
