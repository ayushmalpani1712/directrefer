import { describe, expect, it } from 'vitest'
import { candidateStrip, isFresher, studyLine, topProjects } from './fresher'

describe('fresher', () => {
  it('treats someone with study details and no jobs as a fresher', () => {
    expect(isFresher({ qualification: 'B.Tech', college: 'NIT', graduationYear: 2026 })).toBe(true)
    expect(isFresher({ projects: ['Chat app'] })).toBe(true)
  })
  it('does not treat people with work history as freshers', () => {
    expect(isFresher({ qualification: 'B.Tech', experience: [{ title: 'Engineer', org: 'Acme' }] })).toBe(false)
    expect(isFresher({ college: 'NIT', experienceYears: 2 })).toBe(false)
    expect(isFresher({})).toBe(false)
    expect(isFresher(undefined)).toBe(false)
  })
  it('caps projects at three and never counts them', () => {
    expect(topProjects([{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }])).toEqual(['A', 'B', 'C'])
    expect(topProjects('[{"name":"A"},{"name":"A"},{"name":" "}]')).toEqual(['A'])
    expect(topProjects('not json')).toEqual([])
    expect(topProjects(null)).toEqual([])
  })
  it('builds the study line from what exists', () => {
    expect(studyLine({ qualification: 'B.Tech', graduationYear: 2026, college: 'NIT' })).toBe('B.Tech, 2026 · NIT')
    expect(studyLine({ college: 'NIT' })).toBe('NIT')
  })
  it('shows only true facts in the strip', () => {
    expect(candidateStrip({ college: 'NIT', githubUrl: 'https://github.com/x' }, true)).toEqual(['Resume attached', 'GitHub'])
    expect(candidateStrip({ college: 'NIT' }, false)).toEqual([])
    expect(candidateStrip({ experience: [{ title: 'E', org: 'A' }], noticePeriod: '30 days', githubUrl: 'x' }, false)).toEqual(['Notice: 30 days'])
  })
})
