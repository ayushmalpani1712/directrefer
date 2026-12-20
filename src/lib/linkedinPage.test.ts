import { describe, expect, it } from 'vitest'
import { isLinkedInPage, parseLinkedInPage } from '@/lib/linkedinPage'
import { detectAndParse } from '@/lib/profileParser'

const NOW = new Date('2026-12-20T00:00:00Z')

const DESKTOP = `Priya Raman
Priya Raman
She/Her
Engineering Manager at Acme Payments | Payments, Go, Distributed systems
Acme Payments
National Institute of Technology Karnataka
Bengaluru, Karnataka, India  Contact info
500+ connections
Open to
Add profile section
Enhance profile
Resources
About
About
Engineering manager with 9 years of experience building payment systems. I lead a team of 12.
…see more
Top skills
Go • Kubernetes • PostgreSQL • Java • System design
Activity
Activity
1,204 followers
Create a post
Priya Raman posted this • 2w
We are hiring backend engineers.
Show all posts
Experience
Experience
Acme Payments logo
Engineering Manager
Engineering Manager
Acme Payments · Full-time
Acme Payments · Full-time
Jan 2022 - Present · 4 yrs 11 mos
Jan 2022 to Present · 4 yrs 11 mos
Bengaluru, Karnataka, India · Hybrid
Bengaluru, Karnataka, India · Hybrid
Leading the settlements team. Cut reconciliation time by 40%.
Leading the settlements team. Cut reconciliation time by 40%.
Go, Kubernetes and +3 skills
Northwind Labs logo
Senior Software Engineer
Senior Software Engineer
Northwind Labs · Full-time
Northwind Labs · Full-time
Jul 2017 - Dec 2021 · 4 yrs 6 mos
Jul 2017 to Dec 2021 · 4 yrs 6 mos
Pune, Maharashtra, India
Pune, Maharashtra, India
Show all 4 experiences
Education
Education
National Institute of Technology Karnataka logo
National Institute of Technology Karnataka
National Institute of Technology Karnataka
Bachelor of Technology - BTech, Computer Science
Bachelor of Technology - BTech, Computer Science
2013 - 2017
2013 - 2017
Licenses & certifications
Licenses & certifications
AWS Certified Solutions Architect - Associate
AWS Certified Solutions Architect - Associate
Amazon Web Services (AWS)
Amazon Web Services (AWS)
Issued Mar 2023
Issued Mar 2023
Show credential
Skills
Skills
Go
Go
3 endorsements
Kubernetes
Kubernetes
PostgreSQL
PostgreSQL
Show all 24 skills
Languages
Languages
English
English
Full professional proficiency
Full professional proficiency
Hindi
Hindi
Native or bilingual proficiency
Native or bilingual proficiency
People you may know
From your school
Rahul Mehta
Rahul Mehta
Product Manager at Globex
Connect
Show all
`

const GROUPED = `Arjun Nair
Staff Engineer at Lumen Health
Kochi, Kerala, India · Contact info
312 connections
Experience
Lumen Health
Full-time · 6 yrs 2 mos
Kochi, Kerala, India
Staff Engineer
Mar 2024 - Present · 2 yrs 10 mos
Owns the claims platform.
Senior Engineer
Nov 2020 - Mar 2024 · 3 yrs 5 mos
Tidewater Systems
Software Engineer
Tidewater Systems · Internship
Jun 2019 - Dec 2019 · 7 mos
Education
Cochin University of Science and Technology
BTech, Information Technology
2016 - 2020
Skills
TypeScript
PostgreSQL
`

describe('isLinkedInPage', () => {
  it('spots a copied LinkedIn profile page', () => {
    expect(isLinkedInPage(DESKTOP)).toBe(true)
    expect(isLinkedInPage(GROUPED)).toBe(true)
  })
  it('leaves an ordinary resume alone', () => {
    expect(isLinkedInPage('Priya Raman\nEngineering Manager\n\nExperience\nAcme Payments, Engineering Manager, 2022 - Present\n\nEducation\nNIT Karnataka, BTech, 2013 - 2017\n\nSkills\nGo, Java')).toBe(false)
    expect(isLinkedInPage('Backend engineer at Infosys, 3 years, Pune')).toBe(false)
  })
})

describe('parseLinkedInPage', () => {
  const p = parseLinkedInPage(DESKTOP, NOW)

  it('reads the name, headline and city without page clutter', () => {
    expect(p.fullName?.value).toBe('Priya Raman')
    expect(p.headline?.value).toBe('Engineering Manager at Acme Payments | Payments, Go, Distributed systems')
    expect(p.location?.value).toBe('Bengaluru, Karnataka, India')
  })
  it('reads the about text once', () => {
    expect(p.summary?.value).toBe('Engineering manager with 9 years of experience building payment systems. I lead a team of 12.')
  })
  it('reads each job with title, company, dates and description', () => {
    expect(p.experiences?.value).toEqual([
      { title: 'Engineering Manager', org: 'Acme Payments', period: 'Jan 2022 - Present', desc: 'Leading the settlements team. Cut reconciliation time by 40%.' },
      { title: 'Senior Software Engineer', org: 'Northwind Labs', period: 'Jul 2017 - Dec 2021', desc: '' },
    ])
  })
  it('takes the current job as company and job title, and counts the years', () => {
    expect(p.company?.value).toBe('Acme Payments')
    expect(p.jobTitle?.value).toBe('Engineering Manager')
    expect(p.yearsExperience?.value).toBe(9)
  })
  it('reads education', () => {
    expect(p.education?.value).toEqual([
      { school: 'National Institute of Technology Karnataka', degree: 'Bachelor of Technology - BTech, Computer Science', startYear: 2013, endYear: 2017 },
    ])
  })
  it('keeps real skills only', () => {
    expect(p.skills?.value).toEqual(['Go', 'Kubernetes', 'PostgreSQL', 'Java', 'System design'])
  })
  it('reads certifications and languages', () => {
    expect(p.certifications?.value).toEqual(['AWS Certified Solutions Architect - Associate'])
    expect(p.languages?.value.map((l) => l.name)).toEqual(['English', 'Hindi'])
  })
  it('never takes other people from the page', () => {
    expect(JSON.stringify(p)).not.toContain('Rahul')
    expect(JSON.stringify(p)).not.toContain('hiring backend')
  })
})

describe('parseLinkedInPage with several roles at one company', () => {
  const p = parseLinkedInPage(GROUPED, NOW)

  it('gives every role the company it belongs to', () => {
    expect(p.experiences?.value).toEqual([
      { title: 'Staff Engineer', org: 'Lumen Health', period: 'Mar 2024 - Present', desc: 'Owns the claims platform.' },
      { title: 'Senior Engineer', org: 'Lumen Health', period: 'Nov 2020 - Mar 2024', desc: '' },
      { title: 'Software Engineer', org: 'Tidewater Systems', period: 'Jun 2019 - Dec 2019', desc: '' },
    ])
  })
  it('reads the rest of the profile', () => {
    expect(p.location?.value).toBe('Kochi, Kerala, India')
    expect(p.education?.value[0]?.school).toBe('Cochin University of Science and Technology')
    expect(p.skills?.value).toEqual(['TypeScript', 'PostgreSQL'])
  })
})

describe('detectAndParse', () => {
  it('uses the LinkedIn page reader for a copied profile page', () => {
    const p = detectAndParse(DESKTOP)
    expect(p.source).toBe('linkedin-page')
    expect(p.experiences?.value[0]?.title).toBe('Engineering Manager')
  })
})
