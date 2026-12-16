import { describe, it, expect } from 'vitest'
import { parseResumeSections, mergeExperience, mergeStrings, MAX_PARSE_CHARS } from '@/lib/resumeSections'
import { detectAndParse } from '@/lib/profileParser'

const FIXTURE = [
  'Jane Doe',
  'jane@example.com',
  '+91 98765 43210',
  '',
  'EXPERIENCE',
  'Software Engineer — Acme Corp — Jan 2021 – Present',
  '- Built payment services',
  'Intern, Beta Ltd, 2019 - 2020',
  '',
  'CERTIFICATIONS',
  'AWS Certified Developer',
  '',
  'PROJECTS',
  'Ledger App: budgeting tool (React, Node)',
  '',
  'ACHIEVEMENTS',
  'Won Smart India Hackathon 2022',
].join('\n')

describe('parseResumeSections', () => {
  const r = parseResumeSections(FIXTURE)

  it('reads jobs', () => {
    expect(r.experiences?.value).toHaveLength(2)
    const [a, b] = r.experiences!.value
    expect(a.title).toBe('Software Engineer')
    expect(a.org).toBe('Acme Corp')
    expect(a.period).toContain('2021')
    expect(b.org).toBe('Beta Ltd')
    expect(r.experiences?.confidence).toBe('high')
  })

  it('reads certifications, projects, achievements, phone', () => {
    expect(r.certifications?.value).toEqual(['AWS Certified Developer'])
    expect(r.projects?.value[0].name).toBe('Ledger App')
    expect(r.projects?.value[0].tags).toEqual(['React', 'Node'])
    expect(r.achievements?.value).toEqual(['Won Smart India Hackathon 2022'])
    expect(r.phone?.value).toBe('+91 98765 43210')
  })

  it('invents nothing', () => {
    const hay = FIXTURE.toLowerCase()
    const vals: string[] = []
    r.experiences?.value.forEach((e) => vals.push(e.title, e.org, e.period, e.desc))
    r.certifications?.value.forEach((v) => vals.push(v))
    r.projects?.value.forEach((p) => vals.push(p.name, p.desc, ...p.tags))
    r.achievements?.value.forEach((v) => vals.push(v))
    if (r.phone) vals.push(r.phone.value)
    expect(vals.length).toBeGreaterThan(5)
    for (const v of vals) expect(hay).toContain(v.toLowerCase())
  })

  it('resume without headings', () => {
    expect(parseResumeSections('Just a paragraph about me.')).toEqual({})
  })

  it('does not read year ranges as a phone', () => {
    expect(parseResumeSections('Intern, Beta Ltd, 2019 - 2020').phone).toBeUndefined()
    expect(parseResumeSections('Analyst, Gamma, 2021 – 2023').phone).toBeUndefined()
  })
})

describe('LinkedIn job layout', () => {
  const text = 'Experience\nAcme Corp\nSenior Engineer\nJanuary 2021 - Present (3 years 2 months)\nBangalore, India\nBeta Ltd\nIntern\nJune 2019 - May 2020 (1 year)'

  it('ignores durations and reads company then title', () => {
    const jobs = parseResumeSections(text, { layout: 'linkedin' }).experiences!.value
    expect(jobs).toHaveLength(2)
    expect(jobs[0]).toMatchObject({ title: 'Senior Engineer', org: 'Acme Corp' })
    expect(jobs[1]).toMatchObject({ title: 'Intern', org: 'Beta Ltd' })
    for (const j of jobs) expect(j.title.toLowerCase()).not.toMatch(/year|month/)
  })

  it('ignores unparenthesised durations', () => {
    const jobs = parseResumeSections('Experience\nAcme Corp\nEngineer\n2021 - 2023 3 yrs 2 mos', { layout: 'linkedin' }).experiences!.value
    expect(jobs[0]).toMatchObject({ title: 'Engineer', org: 'Acme Corp' })
  })
})

describe('plain layout', () => {
  it('keeps title then company', () => {
    const jobs = parseResumeSections('Experience\nSoftware Engineer\nAcme Corp\nJan 2021 - Present\n- built things').experiences!.value
    expect(jobs[0]).toMatchObject({ title: 'Software Engineer', org: 'Acme Corp' })
  })
})

describe('detectAndParse', () => {
  it('caps input length', () => {
    const t = performance.now()
    detectAndParse('a '.repeat(60_000))
    expect(performance.now() - t).toBeLessThan(500)
    expect(MAX_PARSE_CHARS).toBe(50_000)
  })

  it('attaches sections for text', () => {
    const p = detectAndParse(FIXTURE)
    expect(p.experiences?.value).toHaveLength(2)
    expect(p.phone?.value).toBe('+91 98765 43210')
  })
})

describe('merge helpers', () => {
  const jobs = parseResumeSections(FIXTURE).experiences!.value

  it('mergeExperience tolerates legacy rows missing an org or title', () => {
    const legacy = [{ title: 'Dev' } as never, { org: 'Acme' } as never]
    const merged = mergeExperience(legacy, [{ title: 'Dev', org: '', period: '', desc: '' }, { title: 'SRE', org: 'Acme', period: '', desc: '' }])
    expect(merged).toHaveLength(3)
  })

  it('mergeExperience skips duplicates', () => {
    const existing = [{ title: 'software engineer', org: 'ACME CORP', period: '', desc: '' }]
    expect(mergeExperience(existing, jobs)).toHaveLength(2)
    expect(mergeExperience(existing, jobs)[0]).toBe(existing[0])
  })

  it('mergeStrings keeps existing first, case-insensitive', () => {
    expect(mergeStrings(['A', 'b'], ['B', 'c'])).toEqual(['A', 'b', 'c'])
  })
})
