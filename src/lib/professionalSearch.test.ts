import { describe, it, expect } from 'vitest'
import { searchProfessionals } from './professionalSearch'

const pro = (id: string, o: Record<string, unknown> = {}) => ({
  id, name: id, designation: '', company: 'Acme', location: 'Pune', skills: [] as string[],
  responseRate: 0, successRate: 0, rating: 0, reviews: 0, avgReplyHours: 0, referralsCompleted: 0, joinedDaysAgo: 0, ...o,
})

const none = { q: '', company: [], skill: [], location: [], sort: 'recent' }

describe('searchProfessionals', () => {
  it('sorts recently joined first', () => {
    const list = [pro('old', { joinedDaysAgo: 300 }), pro('new', { joinedDaysAgo: 2 }), pro('mid', { joinedDaysAgo: 40 })]
    expect(searchProfessionals(list, none).map((p) => p.id)).toEqual(['new', 'mid', 'old'])
  })

  it('filters by text across name, company and skills, case-insensitive', () => {
    const list = [pro('a', { skills: ['React'] }), pro('b', { company: 'Globex' }), pro('c')]
    expect(searchProfessionals(list, { ...none, q: 'react' }).map((p) => p.id)).toEqual(['a'])
    expect(searchProfessionals(list, { ...none, q: 'glob' }).map((p) => p.id)).toEqual(['b'])
  })

  it('ANDs facets and ORs values within a facet', () => {
    const list = [pro('a', { company: 'X', skills: ['go'] }), pro('b', { company: 'Y', skills: ['go'] }), pro('c', { company: 'X', skills: ['js'] })]
    expect(searchProfessionals(list, { ...none, company: ['X'], skill: ['go', 'rust'] }).map((p) => p.id)).toEqual(['a'])
  })

  it('does not mutate the input list', () => {
    const list = [pro('a', { joinedDaysAgo: 9 }), pro('b', { joinedDaysAgo: 1 })]
    searchProfessionals(list, none)
    expect(list.map((p) => p.id)).toEqual(['a', 'b'])
  })

  it('orders best match by match score', () => {
    const list = [pro('a'), pro('b')]
    const scores = new Map([['b', 80], ['a', 10]])
    expect(searchProfessionals(list, { ...none, sort: 'best_match' }, scores).map((p) => p.id)).toEqual(['b', 'a'])
  })

  it('puts people who opened the app lately above people who have been away', () => {
    const list = [pro('away', { lastActiveDays: 120 }), pro('unknown', { lastActiveDays: null }), pro('month', { lastActiveDays: 20 }), pro('week', { lastActiveDays: 2 })]
    expect(searchProfessionals(list, { ...none, sort: 'best_match' }).map((p) => p.id)).toEqual(['week', 'month', 'unknown', 'away'])
  })

  it('still lets a better match win over a more recent visit', () => {
    const list = [pro('recent', { lastActiveDays: 1 }), pro('match', { lastActiveDays: 120 })]
    expect(searchProfessionals(list, { ...none, sort: 'best_match' }, new Map([['match', 90], ['recent', 10]])).map((p) => p.id)).toEqual(['match', 'recent'])
  })

  it('puts people with a company and job title first when match scores are equal', () => {
    const list = [pro('a', { company: '', designation: '' }), pro('b', { company: 'Acme', designation: 'Engineer' })]
    expect(searchProfessionals(list, { ...none, sort: 'best_match' }).map((p) => p.id)).toEqual(['b', 'a'])
  })
})
