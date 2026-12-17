import { describe, it, expect } from 'vitest'
import { normalizeExperience } from './proExperience'

describe('normalizeExperience', () => {
  it('returns an empty list for anything that is not a list', () => {
    expect(normalizeExperience(null)).toEqual([])
    expect(normalizeExperience('oops')).toEqual([])
    expect(normalizeExperience({ title: 'x' })).toEqual([])
  })

  it('keeps entries with a title or organisation and fills missing text', () => {
    expect(normalizeExperience([
      { title: 'SDE II', org: 'Acme', period: '2022 - Present', desc: 'Payments' },
      { title: 'Intern' },
      { org: 'Beta Labs', period: 2021 },
      { title: '  ', org: '' },
      'bad',
      null,
    ])).toEqual([
      { title: 'SDE II', org: 'Acme', period: '2022 - Present', desc: 'Payments' },
      { title: 'Intern', org: '', period: '', desc: '' },
      { title: '', org: 'Beta Labs', period: '', desc: '' },
    ])
  })
})
