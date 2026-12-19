import { describe, it, expect } from 'vitest'
import { pickScreeningQuestions, screeningCategoryLabel } from '@/lib/screeningQuestions'

const row = (id: string, name: string, category: string, job_id: string | null, created_at: string) => ({
  id, name, category, job_id, created_at, description: '', weight: 1,
})

describe('pickScreeningQuestions', () => {
  it('keeps one copy of each general question, the newest', () => {
    const picked = pickScreeningQuestions([
      row('a1', 'Experience', 'min_experience_years', null, '2026-09-01T00:00:00Z'),
      row('b1', 'Skills', 'required_skills', null, '2026-09-01T00:00:01Z'),
      row('a2', 'Experience', 'min_experience_years', null, '2026-09-02T00:00:00Z'),
      row('b2', 'Skills', 'required_skills', null, '2026-09-02T00:00:01Z'),
    ], 'job-1')
    expect(picked.map(q => q.id)).toEqual(['a2', 'b2'])
  })

  it('uses the questions written for this job in place of the general ones', () => {
    const picked = pickScreeningQuestions([
      row('g', 'Experience', 'min_experience_years', null, '2026-09-01T00:00:00Z'),
      row('j', 'Portfolio', 'portfolio', 'job-1', '2026-09-03T00:00:00Z'),
    ], 'job-1')
    expect(picked.map(q => q.id)).toEqual(['j'])
  })

  it('never shows questions written for another job', () => {
    const picked = pickScreeningQuestions([
      row('o', 'Portfolio', 'portfolio', 'job-2', '2026-09-03T00:00:00Z'),
      row('g', 'Experience', 'min_experience_years', null, '2026-09-01T00:00:00Z'),
    ], 'job-1')
    expect(picked.map(q => q.id)).toEqual(['g'])
  })

  it('treats names that differ only in case or spacing as the same question', () => {
    const picked = pickScreeningQuestions([
      row('x', ' experience ', 'min_experience_years', null, '2026-09-01T00:00:00Z'),
      row('y', 'Experience', 'min_experience_years', null, '2026-09-02T00:00:00Z'),
    ], 'job-1')
    expect(picked.map(q => q.id)).toEqual(['y'])
  })

  it('returns an empty list when there are no questions', () => {
    expect(pickScreeningQuestions([], 'job-1')).toEqual([])
  })
})

describe('screeningCategoryLabel', () => {
  it('names the known categories in plain words', () => {
    expect(screeningCategoryLabel('min_experience_years')).toBe('Minimum experience')
    expect(screeningCategoryLabel('required_skills')).toBe('Required skills')
    expect(screeningCategoryLabel('min_education')).toBe('Minimum education')
  })

  it('turns an unknown category into readable words', () => {
    expect(screeningCategoryLabel('culture_fit')).toBe('Culture fit')
    expect(screeningCategoryLabel('technical')).toBe('Technical')
  })

  it('returns nothing for an empty category', () => {
    expect(screeningCategoryLabel('')).toBe('')
    expect(screeningCategoryLabel(null)).toBe('')
  })
})

import { missingTemplateCriteria } from '@/lib/screeningQuestions'

describe('missingTemplateCriteria', () => {
  const template = [
    { name: 'Minimum Experience', criterion_type: 'experience' },
    { name: 'Technical Skills', criterion_type: 'skills' },
  ]

  it('returns every question when none is saved yet', () => {
    expect(missingTemplateCriteria(template, [], null)).toEqual(template)
  })

  it('returns nothing when the template is already applied to all jobs', () => {
    const existing = template.map(t => ({ ...t, job_id: null }))
    expect(missingTemplateCriteria(template, existing, null)).toEqual([])
  })

  it('returns only the questions that are not saved yet', () => {
    const existing = [{ name: ' minimum experience ', criterion_type: 'experience', job_id: null }]
    expect(missingTemplateCriteria(template, existing, null)).toEqual([template[1]])
  })

  it('treats one job and all jobs as separate places', () => {
    const existing = template.map(t => ({ ...t, job_id: null }))
    expect(missingTemplateCriteria(template, existing, 'job-1')).toEqual(template)
    const forJob = template.map(t => ({ ...t, job_id: 'job-1' }))
    expect(missingTemplateCriteria(template, forJob, 'job-1')).toEqual([])
    expect(missingTemplateCriteria(template, forJob, 'job-2')).toEqual(template)
  })
})
