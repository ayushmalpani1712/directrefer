import { describe, expect, it } from 'vitest'
import { NOTE_KINDS, NOTE_MAX_LENGTH, hasPlaceholder, noteTemplate } from './noteTemplates'

describe('noteTemplate', () => {
  it('never leaves raw brackets, whatever is missing', () => {
    for (const { key } of NOTE_KINDS) {
      expect(hasPlaceholder(noteTemplate(key, { referrerName: 'Priya Sharma' }))).toBe(false)
      expect(hasPlaceholder(noteTemplate(key, { referrerName: '', company: '', jobTitle: '' }))).toBe(false)
    }
  })

  it('uses the job title and company as soon as they are typed', () => {
    expect(noteTemplate('short', { referrerName: 'Priya Sharma', company: 'Northwind' })).toContain('a role at Northwind')
    expect(noteTemplate('short', { referrerName: 'Priya Sharma', company: 'Northwind', jobTitle: 'Backend Engineer' })).toContain('the Backend Engineer role at Northwind')
    expect(noteTemplate('short', { referrerName: 'Priya Sharma', jobTitle: 'Backend Engineer' })).toContain('the Backend Engineer role and')
  })

  it('greets by first name', () => {
    expect(noteTemplate('short', { referrerName: 'Priya Sharma' }).startsWith('Hi Priya,')).toBe(true)
    expect(noteTemplate('short', { referrerName: '' }).startsWith('Hi there,')).toBe(true)
  })

  it('fills experience and education from the profile', () => {
    expect(noteTemplate('experienced', { referrerName: 'P', lastTitle: 'Analyst', lastOrg: 'Harbor' })).toContain('I most recently worked as Analyst at Harbor.')
    expect(noteTemplate('experienced', { referrerName: 'P', headline: 'Data analyst with SQL.' })).toContain('A little about me: Data analyst with SQL.')
    expect(noteTemplate('fresher', { referrerName: 'P', degree: 'B.Tech', school: 'NIT Trichy' })).toContain('I studied B.Tech at NIT Trichy and I am applying')
    expect(noteTemplate('fresher', { referrerName: 'P' })).toContain('I am at the start of my career and I am applying')
  })

  it('adds up to three skills from the profile, and reads well without any', () => {
    expect(noteTemplate('experienced', { referrerName: 'P', skills: ['Java', 'SQL', 'React', 'Go'] })).toContain('My main skills are Java, SQL and React.')
    expect(noteTemplate('fresher', { referrerName: 'P', skills: ['Python'] })).toContain('I have worked with Python in my studies and projects.')
    expect(noteTemplate('experienced', { referrerName: 'P', skills: ['Java'] })).toContain('My main skill is Java.')
    expect(noteTemplate('experienced', { referrerName: 'P' })).not.toContain('skill')
    expect(noteTemplate('fresher', { referrerName: 'P', company: 'Northwind' })).toContain('start my career at Northwind')
  })

  it('stays inside the length limit with long details', () => {
    const long = 'x'.repeat(120)
    for (const { key } of NOTE_KINDS) {
      const note = noteTemplate(key, { referrerName: 'Priya', company: long, jobTitle: long, lastTitle: long, lastOrg: long, degree: long, school: long, skills: ['Java', 'SQL', 'React'] })
      expect(note.length).toBeLessThanOrEqual(NOTE_MAX_LENGTH)
    }
  })

  it('strips brackets a person typed into the job title', () => {
    expect(hasPlaceholder(noteTemplate('short', { referrerName: 'P', jobTitle: '[job title]' }))).toBe(false)
  })

  it('spots a placeholder the person left in', () => {
    expect(hasPlaceholder('I have [X] years')).toBe(true)
    expect(hasPlaceholder('No brackets here')).toBe(false)
  })
})
