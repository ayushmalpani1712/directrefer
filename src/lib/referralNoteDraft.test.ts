import { describe, expect, it } from 'vitest'
import { draftReferralNote } from './referralNoteDraft'

describe('draftReferralNote', () => {
  it('writes four lines from a full profile', () => {
    const note = draftReferralNote({
      name: 'Asha Rao', professionalName: 'Vikram Shah', company: 'Acme', role: 'Data Analyst', headline: 'Analyst',
      skills: ['SQL', 'Python', 'Tableau', 'Excel'], experience: [{ title: 'Analyst', org: 'Beta Ltd' }], noticePeriod: '30 days',
    })
    const lines = note.split('\n')
    expect(lines).toHaveLength(4)
    expect(lines[0]).toBe('Hi Vikram, I’m Asha Rao, Analyst. I’d like to ask for your referral for the Data Analyst role at Acme.')
    expect(lines[1]).toBe('Most recently I worked as Analyst at Beta Ltd.')
    expect(lines[2]).toBe('My strongest skills for this role are SQL, Python and Tableau.')
    expect(lines[3]).toBe('My resume is attached and my notice period is 30 days. Thank you for taking a look.')
    expect(note.length).toBeGreaterThanOrEqual(40)
  })
  it('uses education and why-fit when there is no job', () => {
    const note = draftReferralNote({ name: 'Ravi', role: 'Intern', education: [{ school: 'NIT Trichy', degree: 'B.Tech' }], whyFit: 'I built two shipping apps' })
    expect(note).toContain('I studied B.Tech at NIT Trichy.')
    expect(note).toContain('Why I fit: I built two shipping apps.')
  })
  it('never invents facts for an empty profile', () => {
    const note = draftReferralNote({ name: 'Ravi', headline: 'Job Seeker' })
    expect(note).toBe('Hi, I’m Ravi. I’d like to ask for your referral for a role on your team.\nMy resume is attached. Thank you for taking a look.')
  })
})
