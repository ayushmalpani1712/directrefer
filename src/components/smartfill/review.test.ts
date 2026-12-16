import { describe, it, expect } from 'vitest'
import type { StudentProfile } from '@/context/AppContext'
import type { ParsedProfile } from '@/lib/profileParser'
import {
  applyDraftFields,
  buildProfessionalPatch,
  buildReview,
  buildStudentPatch,
  existingValuesFor,
  formatResumeSize,
  toDraftFields,
} from '@/components/smartfill/review'

const student = {
  name: 'Ada', headline: '', location: 'Pune', email: '', openToWork: true, profileCompletion: 0,
  verified: false, gradient: '', skills: ['Go'], preferredRoles: ['SRE'], preferredCompanies: [],
  expectedSalary: '', careerInterests: [], languages: [], experience: [],
  education: [{ school: 'IIT', degree: 'BTech', period: '2018', detail: '' }],
  projects: [], certifications: [], achievements: [], links: { linkedin: '', github: '', website: '' },
} as StudentProfile

const parsed: ParsedProfile = {
  source: 'text',
  jobTitle: { value: 'Backend engineer', confidence: 'high' },
  location: { value: 'Mumbai', confidence: 'high' },
  education: { value: [{ school: 'BITS', degree: 'MSc' }], confidence: 'low' },
  certifications: { value: ['CKA'], confidence: 'high' },
}

const ctx = { role: 'student' as const, existing: existingValuesFor('student', undefined, student), student, suggestion: null }

describe('smartfill review', () => {
  it('keeps existing values unless replace is chosen, and adds to preferred roles', () => {
    const r = buildReview(parsed, ctx)
    expect(r.fields.find((f) => f.key === 'location')?.choice).toBe('keep')
    expect(r.fields.find((f) => f.key === 'education')?.choice).toBe('keep')
    const patch = buildStudentPatch(r, parsed, student)
    expect(patch).toEqual({
      headline: 'Backend engineer',
      preferredRoles: ['SRE', 'Backend engineer'],
      certifications: ['CKA'],
    })
  })

  it('a restored draft cannot turn a now-existing value into an overwrite', () => {
    const r = buildReview(parsed, ctx)
    const restored = applyDraftFields(r, [
      { key: 'location', value: 'Mumbai', choice: 'new' },
      { key: 'jobTitle', value: 'Backend lead', choice: 'keep' },
      { key: 'list:certifications:0', value: '', choice: 'keep' },
    ])
    expect(restored.fields.find((f) => f.key === 'location')?.choice).toBe('keep')
    const title = restored.fields.find((f) => f.key === 'jobTitle')
    expect(title?.value).toBe('Backend lead')
    expect(title?.choice).toBe('new')
    expect(restored.lists[0].items[0].checked).toBe(false)
    expect(toDraftFields(restored)).toContainEqual({ key: 'list:certifications:0', value: '', choice: 'keep' })
  })

  it('never writes an empty value even when replace is chosen', () => {
    const r = buildReview({ source: 'text', fullName: { value: 'Grace', confidence: 'high' } }, {
      role: 'professional',
      existing: existingValuesFor('professional', { name: 'G' } as never, undefined),
      student: undefined,
      suggestion: null,
    })
    const cleared = { ...r, fields: r.fields.map((f) => ({ ...f, value: ' ', choice: 'replace' as const })) }
    expect(buildProfessionalPatch(cleared)).toEqual({})
  })

  it('formats resume sizes like the profile page', () => {
    expect(formatResumeSize(2048)).toBe('2 KB')
    expect(formatResumeSize(3 * 1024 * 1024)).toBe('3.0 MB')
  })

  it('professional years of experience default to keep and are only written on replace', () => {
    const r = buildReview({ source: 'text', startDate: { value: '2015-01', confidence: 'high' } }, {
      role: 'professional',
      existing: existingValuesFor('professional', { yearsExp: 5 } as never, undefined),
      student: undefined,
      suggestion: null,
    })
    const row = r.fields.find((f) => f.key === 'startDate')
    expect(row?.existing).toBe('5 yrs')
    expect(row?.choice).toBe('keep')
    expect(buildProfessionalPatch(r)).toEqual({})
    const replaced = { ...r, fields: r.fields.map((f) => ({ ...f, choice: 'replace' as const })) }
    expect(buildProfessionalPatch(replaced).yearsExp).toBeGreaterThan(5)
  })
})
