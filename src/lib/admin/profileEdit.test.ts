import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/lib/log', () => ({ logAdminAction: vi.fn() }))

import { SEEKER_FIELDS, WORK_FIELDS, ACCOUNT_FIELDS, changedLabels, findProblem, toForm, toPatch, withSeekerExtras, type RowValue } from './profileEdit'

const seeker = {
  headline: 'Analyst',
  bio: null,
  skills: ['SQL', 'Excel'],
  certifications: ['PMP'],
  experience: [{ title: 'Intern', org: 'Acme', period: '2022', desc: 'Reports', id: 7 }],
  education: [{ school: 'IIT', degree: 'BTech', period: '2018 - 2022', detail: '' }],
  projects: [{ name: 'Shop', desc: 'A store', tags: ['React', 'Node'] }],
  is_open_to_work: false,
}

describe('admin profile editor', () => {
  it('sends nothing when nothing was changed', () => {
    const form = toForm(SEEKER_FIELDS, seeker)
    expect(toPatch(SEEKER_FIELDS, form, toForm(SEEKER_FIELDS, seeker))).toEqual({})
  })

  it('sends only the fields that changed', () => {
    const before = toForm(SEEKER_FIELDS, seeker)
    const after = { ...before, headline: '  Senior analyst ', skills: 'SQL\nExcel\n\nPython\nsql' }
    const patch = toPatch(SEEKER_FIELDS, before, after)
    expect(patch).toEqual({ headline: 'Senior analyst', skills: ['SQL', 'Excel', 'Python'] })
    expect(changedLabels(SEEKER_FIELDS, patch)).toEqual(['Headline', 'Skills'])
  })

  it('clears an optional text field to empty, and keeps required columns as empty text', () => {
    const before = toForm(SEEKER_FIELDS, seeker)
    expect(toPatch(SEEKER_FIELDS, before, { ...before, headline: '' })).toEqual({ headline: null })
    const work = toForm(WORK_FIELDS, { company_name: 'Acme', job_title: 'Dev', referral_capacity: 5 })
    expect(toPatch(WORK_FIELDS, work, { ...work, company_name: ' ' })).toEqual({ company_name: '' })
  })

  it('keeps details it does not show when a list entry is edited', () => {
    const before = toForm(SEEKER_FIELDS, seeker)
    const rows = (before.experience as RowValue[]).map((r) => ({ ...r, values: { ...r.values, title: 'Analyst intern' } }))
    const patch = toPatch(SEEKER_FIELDS, before, { ...before, experience: rows })
    expect(patch.experience).toEqual([{ title: 'Analyst intern', org: 'Acme', period: '2022', desc: 'Reports', id: 7 }])
  })

  it('turns project tags back into a list and drops empty rows', () => {
    const before = toForm(SEEKER_FIELDS, seeker)
    const rows = [...(before.projects as RowValue[]), { values: { name: '', tags: '', desc: '' }, extra: {} }, { values: { name: 'Blog', tags: 'Next, , CSS', desc: '' }, extra: {} }]
    const patch = toPatch(SEEKER_FIELDS, before, { ...before, projects: rows })
    expect(patch.projects).toEqual([{ name: 'Shop', desc: 'A store', tags: ['React', 'Node'] }, { name: 'Blog', desc: '', tags: ['Next', 'CSS'] }])
  })

  it('keeps college and degree in step with the first education entry', () => {
    expect(withSeekerExtras({ education: [{ school: 'NIT', degree: 'MTech', period: '2020 - 2022', detail: '' }] })).toMatchObject({ college: 'NIT', qualification: 'MTech', graduation_year: 2022 })
    expect(withSeekerExtras({ education: [] })).toMatchObject({ college: null, qualification: null })
    expect(withSeekerExtras({ headline: 'x' })).toEqual({ headline: 'x' })
  })

  it('reads lists stored as text and ignores entries that are not text', () => {
    const form = toForm(SEEKER_FIELDS, { certifications: '["A","B"]', achievements: ['Won', { odd: true }] })
    expect(form.certifications).toBe('A\nB')
    expect(form.achievements).toBe('Won')
  })

  it('stops bad values before saving', () => {
    const account = toForm(ACCOUNT_FIELDS, { full_name: 'Riya', role: 'job_seeker', status: 'active' })
    expect(findProblem(ACCOUNT_FIELDS, account)).toBeNull()
    expect(findProblem(ACCOUNT_FIELDS, { ...account, full_name: ' ' })).toBe('Full name cannot be empty.')
    const work = toForm(WORK_FIELDS, { referral_capacity: 5 })
    expect(findProblem(WORK_FIELDS, { ...work, referral_capacity: '25' })).toBe('Referrals per month must be 20 or less.')
    expect(findProblem(WORK_FIELDS, { ...work, years_experience: '2.5' })).toBe('Years of experience must be a whole number.')
  })
})
