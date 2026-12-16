import { describe, it, expect } from 'vitest'
import { detectAndParse } from '@/lib/profileParser'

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
