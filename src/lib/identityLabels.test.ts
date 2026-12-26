import { describe, expect, it } from 'vitest'
import { cleanCompanyName, cleanJobTitle } from './identityLabels'

describe('cleanJobTitle', () => {
  it('drops account-type words that are not a real job title', () => {
    expect(cleanJobTitle('Professional')).toBe('')
    expect(cleanJobTitle(' job seeker ')).toBe('')
    expect(cleanJobTitle(null)).toBe('')
  })
  it('keeps real titles', () => {
    expect(cleanJobTitle('Professional Services Lead')).toBe('Professional Services Lead')
    expect(cleanJobTitle('SR. QA')).toBe('SR. QA')
  })
})

describe('cleanCompanyName', () => {
  it('drops placeholders', () => {
    expect(cleanCompanyName('Company')).toBe('')
    expect(cleanCompanyName('[C] Company')).toBe('')
    expect(cleanCompanyName('')).toBe('')
  })
  it('keeps real names', () => {
    expect(cleanCompanyName('Directrefer')).toBe('Directrefer')
    expect(cleanCompanyName('The Company Store')).toBe('The Company Store')
  })
})
