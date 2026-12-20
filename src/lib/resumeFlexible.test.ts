import { describe, it, expect } from 'vitest'
import { detectAndParse, isLikelyLinkedInPdf } from '@/lib/profileParser'

const PLAIN = `Asha Rao
Data Analyst | SQL | Python
asha.rao@example.com | +91 98765 43210 | Pune, India

PROFESSIONAL SUMMARY
Analyst with three years of experience turning sales data into weekly decisions.

▸ WORK HISTORY:
Data Analyst, Zeta Labs | Jan 2021 - Present
• Built reporting dashboards for the sales team
Analyst Intern, Kite Retail | 06/2020 - 12/2020
• Wrote SQL reports

Technical Skills
Languages: Python, SQL, R
Tools: Excel, Tableau | Power BI

Academic Projects
Churn model: Predicted customer churn (Python, scikit-learn)

Education
B.Tech in Computer Science
Vellore Institute of Technology | 2016 - 2020
Class XII, Delhi Public School, 2016

Awards and Achievements
Winner, Smart India Hackathon 2019`

describe('detectAndParse on a plain resume with flexible headings', () => {
  const p = detectAndParse(PLAIN)

  it('reads the name and headline from the top of the resume', () => {
    expect(p.fullName?.value).toBe('Asha Rao')
    expect(p.jobTitle?.value).toBe('Data Analyst | SQL | Python')
  })

  it('uses the summary section as the summary', () => {
    expect(p.summary?.value).toBe('Analyst with three years of experience turning sales data into weekly decisions.')
  })

  it('finds jobs under a decorated "Work history" heading, including MM/YYYY dates', () => {
    expect(p.experiences?.value.map((e) => [e.title, e.org])).toEqual([
      ['Data Analyst', 'Zeta Labs'],
      ['Analyst Intern', 'Kite Retail'],
    ])
    expect(p.experiences?.value[1].period).toBe('06/2020 - 12/2020')
  })

  it('reads skills from a skills section, dropping labels', () => {
    expect(p.skills?.value).toEqual(['Python', 'SQL', 'R', 'Excel', 'Tableau', 'Power BI'])
  })

  it('reads projects under "Academic Projects"', () => {
    expect(p.projects?.value[0]).toMatchObject({ name: 'Churn model', tags: ['Python', 'scikit-learn'] })
  })

  it('reads education entries with school, degree and years', () => {
    expect(p.education?.value).toEqual([
      { school: 'Vellore Institute of Technology', degree: 'B.Tech in Computer Science', startYear: 2016, endYear: 2020 },
      { school: 'Delhi Public School', degree: 'Class XII', endYear: 2016 },
    ])
  })

  it('reads achievements under "Awards and Achievements"', () => {
    expect(p.achievements?.value).toEqual(['Winner, Smart India Hackathon 2019'])
  })
})

describe('detectAndParse text clean-up', () => {
  it('finds sections after ligatures and letter-spaced headings are cleaned', () => {
    const p = detectAndParse('Ravi Kumar\n\nE X P E R I E N C E\nSoftware Engineer, Oﬃce Tools Ltd | 2019 - 2022\n\nS K I L L S\nJava, Spring')
    expect(p.experiences?.value[0]).toMatchObject({ title: 'Software Engineer', org: 'Office Tools Ltd' })
    expect(p.skills?.value).toEqual(['Java', 'Spring'])
  })

  it('reads an inline "Skills:" heading', () => {
    const p = detectAndParse('Neha Singh\nExperience\nDesigner, Kite | 2020 - Present\nSkills: Figma, Sketch, User research')
    expect(p.skills?.value).toEqual(['Figma', 'Sketch', 'User research'])
  })

  it('does not guess a name from free text with no resume headings', () => {
    const p = detectAndParse('Product designer at Kite with five years of experience in fintech apps and design systems.')
    expect(p.fullName).toBeUndefined()
  })
})

const TWO_COLUMN = `Rohan Desai
Data Analyst
CONTACT
rohan.d@example.com
Mumbai, India
SKILLS
Python
SQL
Power BI
Excel
EDUCATION
B.Sc Statistics
St. Xavier's College
2017 – 2020

EXPERIENCE
Data Analyst, Nimbus Retail
Aug 2021 – Present
Built weekly sales dashboards in Power BI
Automated stock reports with Python
Junior Analyst, Crest Finance
Jun 2020 – Jul 2021
Cleaned loan data for the risk team
ACHIEVEMENTS
Top 10, Kaggle Retail Forecasting Challenge 2022`

describe('detectAndParse on a two-column resume read column by column', () => {
  it('is not mistaken for a LinkedIn export', () => {
    expect(isLikelyLinkedInPdf(TWO_COLUMN)).toBe(false)
  })

  const p = detectAndParse(TWO_COLUMN)

  it('splits "Title, Company" when the dates sit on the next line', () => {
    expect(p.experiences?.value.map((e) => [e.title, e.org, e.period])).toEqual([
      ['Data Analyst', 'Nimbus Retail', 'Aug 2021 – Present'],
      ['Junior Analyst', 'Crest Finance', 'Jun 2020 – Jul 2021'],
    ])
    expect(p.experiences?.value[0].desc).toBe('Built weekly sales dashboards in Power BI Automated stock reports with Python')
  })

  it('reads name, headline, skills and education', () => {
    expect(p.fullName?.value).toBe('Rohan Desai')
    expect(p.jobTitle?.value).toBe('Data Analyst')
    expect(p.skills?.value).toEqual(['Python', 'SQL', 'Power BI', 'Excel'])
    expect(p.education?.value).toEqual([{ school: "St. Xavier's College", degree: 'B.Sc Statistics', startYear: 2017, endYear: 2020 }])
  })
})

describe('plain resume with title, company and dates on separate lines', () => {
  it('reads title and company from the two lines above the dates', () => {
    const p = detectAndParse(
      'Experience\nProduct Designer\nKite Studio\nMar 2019 - Present\n• Led the redesign of checkout\nDesigner\nOrbit Labs\n2017 - 2019',
    )
    expect(p.experiences?.value.map((e) => [e.title, e.org])).toEqual([
      ['Product Designer', 'Kite Studio'],
      ['Designer', 'Orbit Labs'],
    ])
  })
})

describe('a plain resume that lists a LinkedIn address', () => {
  const RESUME = `Priya Raman
Engineering Manager at Acme Payments
Bengaluru, Karnataka
priya.sample@example.com | +91 98765 43210 | linkedin.com/in/priya-sample | github.com/priya-sample

SUMMARY
Engineering manager with 9 years of experience building payment systems.

EXPERIENCE
Engineering Manager, Acme Payments
Mar 2022 - Present
Lead the settlements team. Cut reconciliation time by half.

Senior Software Engineer, Globex Technologies
Jun 2018 - Feb 2022
Built the ledger service in Go.

EDUCATION
National Institute of Technology, Trichy
B.Tech, Computer Science, 2011 - 2015

SKILLS
Go, Java, Kubernetes, PostgreSQL
`
  const parsed = detectAndParse(RESUME)

  it('is not treated as a LinkedIn export', () => {
    expect(isLikelyLinkedInPdf(RESUME)).toBe(false)
    expect(parsed.source).toBe('text')
  })

  it('never takes a sentence from a job description as the location', () => {
    expect(parsed.location?.value ?? '').not.toMatch(/settlements/)
  })

  it('reads the location and a clean job title from the top of the page', () => {
    expect(parsed.location?.value).toBe('Bengaluru, Karnataka')
    expect(parsed.location?.confidence).toBe('low')
    expect(parsed.jobTitle?.value).toBe('Engineering Manager')
    expect(parsed.company?.value).toBe('Acme Payments')
  })

  it('does not mistake a two-part headline for a place', () => {
    expect(detectAndParse('Asha Rao\nBackend Engineer, Fintech Lead\n\nSKILLS\nGo, Java').location).toBeUndefined()
  })

  it('splits the job title from the company', () => {
    expect(parsed.experiences?.value[0]).toMatchObject({ title: 'Engineering Manager', org: 'Acme Payments', period: 'Mar 2022 - Present' })
    expect(parsed.experiences?.value[1]).toMatchObject({ title: 'Senior Software Engineer', org: 'Globex Technologies' })
  })
})
