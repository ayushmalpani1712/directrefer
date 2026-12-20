import { describe, it, expect } from 'vitest'
import type { StudentProfile } from '@/context/AppContext'
import type { ParsedProfile } from '@/lib/profileParser'
import {
  applyDraftFields,
  buildProfessionalPatch,
  buildRecruiterPatch,
  buildReview,
  buildStudentPatch,
  buildLanguagesPatch,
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
    expect(r.fields.find((f) => f.key === 'education')).toBeUndefined()
    const patch = buildStudentPatch(r, parsed, student)
    expect(patch).toEqual({
      headline: 'Backend engineer',
      preferredRoles: ['SRE', 'Backend engineer'],
      certifications: ['CKA'],
      education: [
        { school: 'IIT', degree: 'BTech', period: '2018', detail: '' },
        { school: 'BITS', degree: 'MSc', period: '', detail: '' },
      ],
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
    expect(restored.lists.find((l) => l.key === 'certifications')?.items[0].checked).toBe(false)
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

  it('shows student education as a read-only list and only adds ticked entries', () => {
    const p: ParsedProfile = {
      source: 'text',
      education: { value: [{ school: 'IIT', degree: 'BTech' }, { school: 'BITS', degree: 'MSc', startYear: 2019, endYear: 2021 }], confidence: 'high' },
    }
    const r = buildReview(p, ctx)
    expect(r.fields.some((f) => f.key === 'education')).toBe(false)
    const row = r.lists.find((l) => l.key === 'education')
    expect(row?.items.map((i) => [i.label, i.present, i.checked])).toEqual([
      ['IIT · BTech', true, false],
      ['BITS · MSc', false, true],
    ])
    expect(buildStudentPatch(r, p, student).education).toEqual([
      { school: 'IIT', degree: 'BTech', period: '2018', detail: '' },
      { school: 'BITS', degree: 'MSc', period: '2021', detail: '' },
    ])
    const unticked = { ...r, lists: r.lists.map((l) => ({ ...l, items: l.items.map((i) => ({ ...i, checked: false })) })) }
    expect(buildStudentPatch(unticked, p, student).education).toBeUndefined()
  })

  it('offers professionals the college, but not an education list', () => {
    const r = buildReview({ source: 'text', education: { value: [{ school: 'IIT' }], confidence: 'high' } }, {
      role: 'professional',
      existing: existingValuesFor('professional', undefined, undefined),
      student: undefined,
      suggestion: null,
    })
    expect(r.fields.map((f) => [f.key, f.value])).toEqual([['college', 'IIT']])
    expect(r.lists).toEqual([])
  })

  it('hides student company and start date when imported jobs carry them', () => {
    const p: ParsedProfile = {
      source: 'text',
      company: { value: 'Acme', confidence: 'high' },
      startDate: { value: '2020-01', confidence: 'high' },
      experiences: { value: [{ title: 'Engineer', org: 'Acme', period: '2020 - Present', desc: '' }], confidence: 'high' },
    }
    const r = buildReview(p, ctx)
    expect(r.fields.map((f) => f.key)).toEqual([])
  })

  it('hides student company and start date when experience is already on the profile', () => {
    const withExp = { ...student, experience: [{ title: 'Dev', org: 'Old', period: '1 yr', desc: '' }] }
    const p: ParsedProfile = {
      source: 'text',
      company: { value: 'Acme', confidence: 'high' },
      startDate: { value: '2020-01', confidence: 'high' },
    }
    const r = buildReview(p, { ...ctx, existing: existingValuesFor('student', undefined, withExp), student: withExp })
    expect(r.fields.map((f) => f.key)).toEqual([])
  })

  it('saves an edited student company even without a start date', () => {
    const p: ParsedProfile = { source: 'text', company: { value: 'Acme', confidence: 'high' } }
    const r = buildReview(p, ctx)
    expect(r.fields.map((f) => f.key)).toEqual(['company'])
    const edited = { ...r, fields: r.fields.map((f) => ({ ...f, value: 'Acme Labs' })) }
    expect(buildStudentPatch(edited, p, student).experience).toEqual([
      { title: 'Recent role', org: 'Acme Labs', period: '', desc: '' },
    ])
  })

  it('saves an edited student start date when no jobs were imported', () => {
    const p: ParsedProfile = { source: 'text', startDate: { value: '2020-01', confidence: 'high' } }
    const r = buildReview(p, ctx)
    const edited = { ...r, fields: r.fields.map((f) => ({ ...f, value: '2016-01' })) }
    const exp = buildStudentPatch(edited, p, student).experience
    expect(exp).toHaveLength(1)
    expect(Number.parseInt(exp![0].period, 10)).toBeGreaterThanOrEqual(10)
  })

  it('handles legacy experience rows missing a title or company', () => {
    const legacy = { ...student, experience: [{ title: 'Dev' } as never, { org: 'Acme' } as never] }
    const p: ParsedProfile = {
      source: 'text',
      experiences: { value: [{ title: 'Dev', org: '', period: '', desc: '' }, { title: 'SRE', org: 'Acme', period: '', desc: '' }], confidence: 'high' },
    }
    const r = buildReview(p, { ...ctx, student: legacy })
    expect(r.lists[0].items.map((i) => i.present)).toEqual([true, false])
    expect(buildStudentPatch(r, p, legacy).experience).toHaveLength(3)
  })
})

describe('smartfill review for recruiters', () => {
  const recruiterParsed: ParsedProfile = {
    source: 'text',
    company: { value: 'Globex', confidence: 'high' },
    jobTitle: { value: 'Head of Hiring', confidence: 'high' },
  }

  it('reads current company and job title so rows default to keep', () => {
    const existing = existingValuesFor('recruiter', undefined, undefined, { company: 'Acme', jobTitle: 'Talent Lead' })
    expect(existing.company).toBe('Acme')
    expect(existing.jobTitle).toBe('Talent Lead')
    const r = buildReview(recruiterParsed, { role: 'recruiter', existing, student: undefined, suggestion: null })
    expect(r.fields.find((f) => f.key === 'company')).toMatchObject({ choice: 'keep', existing: 'Acme' })
    expect(r.fields.find((f) => f.key === 'jobTitle')).toMatchObject({ choice: 'keep', existing: 'Talent Lead' })
    expect(buildRecruiterPatch(r)).toEqual({})
  })

  it('writes the new values only when replace is chosen', () => {
    const existing = existingValuesFor('recruiter', undefined, undefined, { company: 'Acme', jobTitle: 'Talent Lead' })
    const r = buildReview(recruiterParsed, { role: 'recruiter', existing, student: undefined, suggestion: null })
    const replaced = { ...r, fields: r.fields.map((f) => ({ ...f, choice: 'replace' as const })) }
    expect(buildRecruiterPatch(replaced)).toEqual({ company_name: 'Globex', job_title: 'Head of Hiring' })
  })

  it('treats a recruiter with no saved values as new', () => {
    const existing = existingValuesFor('recruiter', undefined, undefined, { company: '', jobTitle: '' })
    const r = buildReview(recruiterParsed, { role: 'recruiter', existing, student: undefined, suggestion: null })
    expect(r.fields.find((f) => f.key === 'company')?.choice).toBe('new')
    expect(buildRecruiterPatch(r)).toEqual({ company_name: 'Globex', job_title: 'Head of Hiring' })
  })
})

describe('smartfill review: languages', () => {
  const withLangs: ParsedProfile = {
    source: 'text',
    languages: { value: [{ name: 'English', proficiency: 'Professional' }, { name: 'Hindi', proficiency: 'Native' }], confidence: 'high' },
  }

  it('job seeker: lists languages on their own and adds only new ones on save', () => {
    const s = { ...student, languages: ['Hindi'] }
    const r = buildReview(withLangs, { ...ctx, student: s, languages: s.languages })
    const row = r.lists.find((l) => l.key === 'languages')
    expect(row?.label).toBe('Languages')
    expect(row?.items.map((i) => [i.label, i.present, i.checked])).toEqual([
      ['English — Professional', false, true],
      ['Hindi — Native', true, false],
    ])
    expect(r.lists.find((l) => l.key === 'certifications')).toBeUndefined()
    expect(buildStudentPatch(r, withLangs, s).languages).toEqual(['Hindi', 'English — Professional'])
    expect(buildLanguagesPatch(r, withLangs, s.languages)).toEqual(['Hindi', 'English — Professional'])
  })

  it('professional and recruiter: offers languages only when their profile can store them', () => {
    const pro = { role: 'professional' as const, existing: existingValuesFor('professional', undefined, undefined), student: undefined, suggestion: null }
    expect(buildReview(withLangs, pro).lists).toEqual([])
    const r = buildReview(withLangs, { ...pro, languages: [] })
    expect(r.lists.map((l) => l.key)).toEqual(['languages'])
    expect(buildLanguagesPatch(r, withLangs, [])).toEqual(['English — Professional', 'Hindi — Native'])
  })

  it('returns no languages patch when nothing new is ticked', () => {
    const r = buildReview(withLangs, { ...ctx, languages: ['English', 'Hindi'] })
    expect(buildLanguagesPatch(r, withLangs, ['English', 'Hindi'])).toBeNull()
  })
})

describe('smartfill review: links', () => {
  const withLinks: ParsedProfile = {
    source: 'text',
    links: { value: { linkedin: 'https://www.linkedin.com/in/ada', github: 'https://github.com/ada', website: 'https://ada.dev' }, confidence: 'high' },
  }

  it('job seeker: offers new links and adds them to the existing ones on save', () => {
    const s = { ...student, links: { linkedin: '', github: '', website: 'https://old.site' } }
    const r = buildReview(withLinks, { ...ctx, existing: existingValuesFor('student', undefined, s), student: s })
    expect(r.fields.filter((f) => ['linkedin', 'github', 'website'].includes(f.key)).map((f) => [f.label, f.choice])).toEqual([
      ['LinkedIn', 'new'],
      ['GitHub', 'new'],
      ['Website', 'keep'],
    ])
    expect(buildStudentPatch(r, withLinks, s).links).toEqual({ linkedin: 'https://www.linkedin.com/in/ada', github: 'https://github.com/ada', website: 'https://old.site' })
  })

  it('hides a link that is already on the profile in another form', () => {
    const s = { ...student, links: { linkedin: 'linkedin.com/in/ada/', github: '', website: '' } }
    const r = buildReview(withLinks, { ...ctx, existing: existingValuesFor('student', undefined, s), student: s })
    expect(r.fields.find((f) => f.key === 'linkedin')).toBeUndefined()
  })

  it('professional: offers LinkedIn and GitHub, not a website', () => {
    const pro = { name: 'Grace', linkedinUrl: '', githubUrl: '' } as never
    const r = buildReview(withLinks, { role: 'professional', existing: existingValuesFor('professional', pro, undefined), student: undefined, suggestion: null })
    expect(r.fields.map((f) => f.key)).toEqual(['linkedin', 'github'])
    expect(buildProfessionalPatch(r)).toEqual({ linkedinUrl: 'https://www.linkedin.com/in/ada', githubUrl: 'https://github.com/ada' })
  })

  it('recruiter: leaves links out', () => {
    const r = buildReview(withLinks, { role: 'recruiter', existing: existingValuesFor('recruiter', undefined, undefined), student: undefined, suggestion: null })
    expect(r.fields).toEqual([])
  })
})

describe('smartfill review for professionals: work history, college and total years', () => {
  const resume: ParsedProfile = {
    source: 'text',
    jobTitle: { value: 'Engineering manager', confidence: 'high' },
    yearsExperience: { value: 9, confidence: 'high' },
    startDate: { value: '2022-03', confidence: 'high' },
    education: { value: [{ school: 'NIT Trichy', degree: 'BTech' }], confidence: 'high' },
    experiences: {
      value: [
        { title: 'Engineering manager', org: 'Acme', period: '2022 - Present', desc: '' },
        { title: 'Senior engineer', org: 'Globex', period: '2018 - 2022', desc: '' },
      ],
      confidence: 'high',
    },
  }
  const blank = { yearsExp: 0, experience: [] } as never
  const build = (pro: never) =>
    buildReview(resume, { role: 'professional', existing: existingValuesFor('professional', pro, undefined), student: undefined, suggestion: null, professional: pro })

  it('fills work history, college and total years on an empty profile', () => {
    const r = build(blank)
    const patch = buildProfessionalPatch(r, resume, blank)
    expect(patch.experience).toHaveLength(2)
    expect(patch.college).toBe('NIT Trichy')
    expect(patch.yearsExp).toBe(9)
    expect(r.fields.find((f) => f.key === 'startDate')).toBeUndefined()
  })

  it('does not add a role that is already on the profile', () => {
    const pro = { yearsExp: 0, experience: [{ title: 'Senior engineer', org: 'Globex', period: '2018 - 2022', desc: 'Mine' }] } as never
    const patch = buildProfessionalPatch(build(pro), resume, pro)
    expect(patch.experience).toHaveLength(2)
    expect(patch.experience?.[0].desc).toBe('Mine')
  })

  it('keeps the college and years the person already entered unless they choose to replace', () => {
    const pro = { yearsExp: 4, college: 'IIT Bombay', experience: [] } as never
    const patch = buildProfessionalPatch(build(pro), resume, pro)
    expect(patch.college).toBeUndefined()
    expect(patch.yearsExp).toBeUndefined()
  })
})
