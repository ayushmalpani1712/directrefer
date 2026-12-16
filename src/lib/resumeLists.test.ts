import { describe, it, expect } from 'vitest'
import {
  splitCertifications,
  parseCertification,
  parseLanguageItems,
  formatLanguage,
  parseStoredLanguage,
  mergeLanguages,
} from '@/lib/resumeLists'

describe('splitCertifications', () => {
  it('splits a clubbed line on pipes, bullets and semicolons', () => {
    expect(
      splitCertifications([
        'NISM Series V-A: Mutual Fund Distributors (Cleared) | NISM Series VIII: Equity Derivatives (In Progress); AWS Cloud Practitioner • Google Analytics',
      ]),
    ).toEqual([
      'NISM Series V-A: Mutual Fund Distributors (Cleared)',
      'NISM Series VIII: Equity Derivatives (In Progress)',
      'AWS Cloud Practitioner',
      'Google Analytics',
    ])
  })

  it('keeps one certification per line and drops bullets, page footers and duplicates', () => {
    expect(splitCertifications(['• CFA Level 1', '- CFA Level 1', 'Page 1 of 2', 'Six Sigma Green Belt'])).toEqual([
      'CFA Level 1',
      'Six Sigma Green Belt',
    ])
  })

  it('does not split names that contain commas', () => {
    expect(splitCertifications(['AWS Certified Solutions Architect, Associate'])).toEqual([
      'AWS Certified Solutions Architect, Associate',
    ])
  })
})

describe('parseCertification', () => {
  it('reads title, issuer and status', () => {
    expect(parseCertification('NISM Series V-A: Mutual Fund Distributors (Cleared)')).toEqual({
      title: 'NISM Series V-A: Mutual Fund Distributors',
      issuer: 'NISM',
      status: 'Cleared',
    })
    expect(parseCertification('NISM Series VIII - Equity Derivatives - In Progress')).toEqual({
      title: 'NISM Series VIII - Equity Derivatives',
      issuer: 'NISM',
      status: 'In progress',
    })
  })

  it('reads an issuer written after the title', () => {
    expect(parseCertification('Data Analytics Professional Certificate, Google')).toEqual({
      title: 'Data Analytics Professional Certificate',
      issuer: 'Google',
    })
    expect(parseCertification('Financial Modelling — issued by Corporate Finance Institute')).toEqual({
      title: 'Financial Modelling',
      issuer: 'Corporate Finance Institute',
    })
  })

  it('leaves a plain title alone', () => {
    expect(parseCertification('Six Sigma Green Belt')).toEqual({ title: 'Six Sigma Green Belt' })
  })
})

describe('parseLanguageItems', () => {
  it('reads LinkedIn proficiency labels', () => {
    expect(parseLanguageItems(['English (Full Professional)', 'Hindi (Native or Bilingual)', 'French (Elementary)'])).toEqual([
      { name: 'English', proficiency: 'Professional' },
      { name: 'Hindi', proficiency: 'Native' },
      { name: 'French', proficiency: 'Basic' },
    ])
  })

  it('reads a comma list with dashes and colons', () => {
    expect(parseLanguageItems(['English - Fluent, Hindi: Native, Marathi'])).toEqual([
      { name: 'English', proficiency: 'Fluent' },
      { name: 'Hindi', proficiency: 'Native' },
      { name: 'Marathi' },
    ])
  })

  it('ignores programming languages and unknown words with no proficiency', () => {
    expect(parseLanguageItems(['Python, SQL, Java'])).toEqual([])
  })
})

describe('stored languages', () => {
  it('formats and reads back the stored text', () => {
    expect(formatLanguage({ name: 'English', proficiency: 'Professional' })).toBe('English — Professional')
    expect(formatLanguage({ name: 'Tamil' })).toBe('Tamil')
    expect(parseStoredLanguage('Hindi — Native')).toEqual({ name: 'Hindi', proficiency: 'Native' })
    expect(parseStoredLanguage('English')).toEqual({ name: 'English' })
    expect(parseStoredLanguage('English (Full Professional)')).toEqual({ name: 'English', proficiency: 'Professional' })
  })

  it('adds new languages without duplicating names and fills a missing proficiency', () => {
    expect(mergeLanguages(['English', 'Hindi — Native'], [{ name: 'english', proficiency: 'Fluent' }, { name: 'Kannada' }])).toEqual([
      'English — Fluent',
      'Hindi — Native',
      'Kannada',
    ])
  })
})
