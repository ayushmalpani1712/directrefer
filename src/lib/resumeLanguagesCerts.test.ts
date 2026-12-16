import { describe, it, expect } from 'vitest'
import { detectAndParse } from '@/lib/profileParser'

const LINKEDIN_SIDEBAR_FIRST = `Contact
priya.sharma@example.com
www.linkedin.com/in/priya-sharma-ra (LinkedIn)
Top Skills
Equity Research
Financial Modeling
Mutual Funds
Languages
English (Full Professional)
Hindi (Native or Bilingual)
Certifications
NISM Series V-A: Mutual Fund Distributors
NISM Series VIII: Equity Derivatives
Honors-Awards
Best Analyst Award 2022

Priya Sharma
Equity Research Analyst at Kotak Securities
Mumbai, Maharashtra, India
Summary
Equity research analyst covering banking and NBFC stocks for institutional clients across India.
Experience
Kotak Securities
Equity Research Analyst
June 2021 - Present (3 years 7 months)
Mumbai, Maharashtra, India
HDFC Bank
Analyst Intern
January 2021 - May 2021 (5 months)
Education
University of Mumbai
Bachelor of Commerce - BCom, Finance · (2016 - 2019)
Page 1 of 2`

describe('LinkedIn "Save to PDF" export with the sidebar first', () => {
  const p = detectAndParse(LINKEDIN_SIDEBAR_FIRST)

  it('is read as a LinkedIn export', () => {
    expect(p.source).toBe('linkedin-pdf')
  })

  it('reads the name, headline and location from the main column, not the sidebar', () => {
    expect(p.fullName?.value).toBe('Priya Sharma')
    expect(p.headline?.value).toBe('Equity Research Analyst at Kotak Securities')
    expect(p.location?.value).toBe('Mumbai, Maharashtra, India')
  })

  it('keeps Top Skills, Languages and Certifications apart', () => {
    expect(p.skills?.value).toEqual(['Equity Research', 'Financial Modeling', 'Mutual Funds'])
    expect(p.languages?.value).toEqual([
      { name: 'English', proficiency: 'Professional' },
      { name: 'Hindi', proficiency: 'Native' },
    ])
    expect(p.certifications?.value).toEqual([
      'NISM Series V-A: Mutual Fund Distributors',
      'NISM Series VIII: Equity Derivatives',
    ])
    expect(p.achievements?.value).toEqual(['Best Analyst Award 2022'])
  })

  it('reads experience and education', () => {
    expect(p.experiences?.value.map((e) => [e.title, e.org])).toEqual([
      ['Equity Research Analyst', 'Kotak Securities'],
      ['Analyst Intern', 'HDFC Bank'],
    ])
    expect(p.experiences?.value[0].desc).toBe('')
    expect(p.education?.value[0]).toMatchObject({ school: 'University of Mumbai', startYear: 2016, endYear: 2019 })
  })
})

describe('plain resumes with languages and clubbed certifications', () => {
  it('splits a clubbed certifications line into separate items', () => {
    const p = detectAndParse(
      'Rahul Verma\nExperience\nAnalyst, Zeta Capital | 2021 - Present\nCertifications\nNISM Series V-A (Cleared) | NISM Series VIII (In Progress) | CFA Level 1',
    )
    expect(p.certifications?.value).toEqual(['NISM Series V-A (Cleared)', 'NISM Series VIII (In Progress)', 'CFA Level 1'])
  })

  it('reads a "Languages:" line inside skills as languages, not skills', () => {
    const p = detectAndParse('Rahul Verma\nSkills\nExcel, Power BI\nLanguages: English (Fluent), Hindi (Native)')
    expect(p.skills?.value).toEqual(['Excel', 'Power BI'])
    expect(p.languages?.value).toEqual([
      { name: 'English', proficiency: 'Fluent' },
      { name: 'Hindi', proficiency: 'Native' },
    ])
  })

  it('keeps programming languages in skills', () => {
    const p = detectAndParse('Rahul Verma\nTechnical Skills\nLanguages: Python, SQL\nTools: Excel')
    expect(p.skills?.value).toEqual(['Python', 'SQL', 'Excel'])
    expect(p.languages).toBeUndefined()
  })

  it('reads a Languages section and never mixes it into certifications', () => {
    const p = detectAndParse('Rahul Verma\nCertifications\nCFA Level 1\nLanguages\nEnglish - Professional\nMarathi - Native')
    expect(p.certifications?.value).toEqual(['CFA Level 1'])
    expect(p.languages?.value).toEqual([
      { name: 'English', proficiency: 'Professional' },
      { name: 'Marathi', proficiency: 'Native' },
    ])
  })
})

describe('LinkedIn export recognised by its page footer', () => {
  it('still counts as a LinkedIn export after page footers are cleaned away', () => {
    const p = detectAndParse('Asha Rao\nProduct Manager\nExperience\nAcme\nProduct Manager\nMarch 2020 - Present\nEducation\nIIT Delhi\nPage 1 of 2')
    expect(p.source).toBe('linkedin-pdf')
  })
})

describe('company names with a legal suffix', () => {
  it('keeps "Inc.", "Ltd" and "Pvt. Ltd." with the company', () => {
    const p = detectAndParse(
      'Asha Rao\nExperience\nSoftware Engineer, Acme, Inc. | Jan 2021 - Present\nAnalyst, Zeta Capital Pvt. Ltd. | Jun 2019 - Dec 2020\nIntern, Orbit Labs, LLC | Jan 2019 - May 2019',
    )
    expect(p.experiences?.value.map((e) => [e.title, e.org])).toEqual([
      ['Software Engineer', 'Acme, Inc.'],
      ['Analyst', 'Zeta Capital Pvt. Ltd.'],
      ['Intern', 'Orbit Labs, LLC'],
    ])
  })
})
