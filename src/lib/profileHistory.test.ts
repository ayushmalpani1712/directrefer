import { describe, it, expect } from 'vitest'
import { historyEntries, formatHistoryDate } from './profileHistory'

describe('historyEntries', () => {
  it('uses plain labels instead of field names', () => {
    expect(historyEntries({ name: 'Asha Rao', yearsExp: 6, designation: 'Engineer', linkedinUrl: 'https://www.linkedin.com/in/asha', bio: 'Hello' })).toEqual([
      { key: 'name', label: 'Name', value: 'Asha Rao' },
      { key: 'yearsExp', label: 'Years of experience', value: '6' },
      { key: 'designation', label: 'Job title', value: 'Engineer' },
      { key: 'linkedinUrl', label: 'LinkedIn', value: 'https://www.linkedin.com/in/asha' },
      { key: 'bio', label: 'About', value: 'Hello' },
    ])
  })
  it('leaves out empty values', () => {
    expect(historyEntries({ company: '', college: null, githubUrl: undefined, location: 'Pune' })).toEqual([{ key: 'location', label: 'Location', value: 'Pune' }])
  })
  it('turns an unknown field name into words', () => {
    expect(historyEntries({ noticePeriod: '30 days', work_mode: 'Remote' }).map((e) => e.label)).toEqual(['Notice period', 'Work mode'])
  })
  it('joins lists and shortens long text', () => {
    const [skills, bio] = historyEntries({ skills: ['Go', 'SQL'], bio: 'x'.repeat(80) })
    expect(skills.value).toBe('Go, SQL')
    expect(bio.value).toBe('x'.repeat(40) + '…')
  })
})

describe('formatHistoryDate', () => {
  it('writes the date the way the rest of the app does, with the time', () => {
    expect(formatHistoryDate(new Date(2026, 11, 18, 3, 59, 42).toISOString())).toBe('Dec 18, 2026, 3:59 AM')
  })
  it('returns nothing for a bad date', () => {
    expect(formatHistoryDate('not a date')).toBe('')
  })
})
