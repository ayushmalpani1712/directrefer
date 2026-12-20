import type { Confidence, EducationEntry, ParsedProfile } from '@/lib/profileParser'
import type { StudentProfile } from '@/context/AppContext'
import type { Professional } from '@/data/constants'
import type { CompanySuggestion } from '@/lib/companyGuess'
import type { ImportDraft } from '@/lib/importDraft'
import { mergeExperience, mergeStrings, type ExperienceGuess, type ProjectGuess } from '@/lib/resumeSections'
import { formatLanguage, mergeLanguages, parseStoredLanguage, type Language } from '@/lib/resumeLists'

export type Role = 'student' | 'professional' | 'recruiter'
export type Choice = 'keep' | 'replace' | 'new'

export interface ReviewField {
  key: string
  label: string
  value: string
  confidence: Confidence
  existing: string
  choice: Choice
}

export type ListKey = 'experiences' | 'education' | 'certifications' | 'projects' | 'achievements' | 'languages'

export interface ListItem {
  id: string
  label: string
  detail: string
  present: boolean
  checked: boolean
}

export interface ListRow {
  key: ListKey
  label: string
  confidence: Confidence
  items: ListItem[]
}

export interface ReviewState {
  fields: ReviewField[]
  lists: ListRow[]
}

export interface ExistingValues {
  name: string
  company: string
  jobTitle: string
  summary: string
  skills: string
  location: string
  startDate: string
  linkedin: string
  github: string
  website: string
  college: string
  yearsTotal: string
}

export interface RecruiterExisting {
  company: string
  jobTitle: string
}

export const NO_RESULT_MESSAGE =
  "We couldn't spot profile details like skills, work history or education in that. Paste your resume text instead, or fill it in yourself."

const EMPTY_EXISTING: ExistingValues = {
  name: '', company: '', jobTitle: '', summary: '', skills: '', location: '', startDate: '',
  linkedin: '', github: '', website: '', college: '', yearsTotal: '',
}

export function tenureMonths(start: string, end = ''): string {
  if (!start) return ''
  const [y1, m1] = start.split('-').map(Number)
  const now = new Date()
  const y2 = end ? Number(end.split('-')[0]) : now.getFullYear()
  const m2 = end ? Number(end.split('-')[1]) : now.getMonth() + 1
  const months = (y2 - y1) * 12 + (m2 - m1)
  if (months < 0) return ''
  const y = Math.floor(months / 12)
  const m = months % 12
  return [y ? `${y} yr${y > 1 ? 's' : ''}` : '', m ? `${m} mo` : ''].filter(Boolean).join(' ') || '0 mo'
}

function yearsLabel(years: number): string {
  return years > 0 ? `${years} yr${years > 1 ? 's' : ''}` : ''
}

export function existingValuesFor(
  role: Role,
  professional: Professional | undefined,
  student: StudentProfile | undefined,
  recruiter?: RecruiterExisting,
): ExistingValues {
  if (role === 'professional') {
    return {
      ...EMPTY_EXISTING,
      name: professional?.name ?? '',
      company: professional?.company ?? '',
      jobTitle: professional?.designation ?? '',
      summary: professional?.bio ?? '',
      skills: (professional?.skills ?? []).join(', '),
      location: professional?.location ?? '',
      startDate: yearsLabel(professional?.yearsExp ?? 0),
      linkedin: professional?.linkedinUrl ?? '',
      github: professional?.githubUrl ?? '',
      college: professional?.college ?? '',
      yearsTotal: yearsLabel(professional?.yearsExp ?? 0),
    }
  }
  if (role === 'recruiter') {
    return { ...EMPTY_EXISTING, company: recruiter?.company?.trim() ?? '', jobTitle: recruiter?.jobTitle?.trim() ?? '' }
  }
  return {
    ...EMPTY_EXISTING,
    name: student?.name ?? '',
    jobTitle: student?.headline ?? '',
    skills: (student?.skills ?? []).join(', '),
    location: student?.location ?? '',
    linkedin: student?.links?.linkedin ?? '',
    github: student?.links?.github ?? '',
    website: student?.links?.website ?? '',
  }
}

const sameLink = (a: string, b: string) => {
  const norm = (u: string) => u.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '')
  return !!a.trim() && norm(a) === norm(b)
}

const lower = (s: string | undefined | null) => (s ?? '').trim().toLowerCase()
const expKey = (e: { title?: string; org?: string }) => `${lower(e.title)}|${lower(e.org)}`
const eduKey = (e: { school?: string; degree?: string }) => `${lower(e.school)}|${lower(e.degree)}`

type StoredEducation = StudentProfile['education'][number]

function toStoredEducation(e: EducationEntry): StoredEducation {
  return {
    school: e.school,
    degree: e.degree ?? '',
    period: e.endYear ? String(e.endYear) : e.startYear ? String(e.startYear) : '',
    detail: '',
  }
}

export function mergeEducation(existing: StoredEducation[], incoming: EducationEntry[]): StoredEducation[] {
  const seen = new Set(existing.map(eduKey))
  const out = [...existing]
  for (const e of incoming) {
    const k = eduKey(e)
    if (!lower(e.school) || seen.has(k)) continue
    seen.add(k)
    out.push(toStoredEducation(e))
  }
  return out
}

export function mergeProjects(existing: ProjectGuess[], incoming: ProjectGuess[]): ProjectGuess[] {
  const seen = new Set(existing.map((p) => lower(p.name)))
  const out = [...existing]
  for (const p of incoming) {
    const k = lower(p.name)
    if (!k || seen.has(k)) continue
    seen.add(k)
    out.push(p)
  }
  return out
}

function experienceRow(parsed: ParsedProfile, current: { title?: string; org?: string }[]): ListRow | null {
  const exp = parsed.experiences?.value ?? []
  if (!exp.length) return null
  const have = new Set(current.map(expKey))
  return {
      key: 'experiences',
      label: 'Experience',
      confidence: parsed.experiences!.confidence,
      items: exp.map((e, i) => {
        const present = have.has(expKey(e))
        return {
          id: String(i),
          label: [e.title, e.org].filter((s) => s.trim()).join(' · ') || e.period || 'Role without a title',
          detail: present ? 'Already on your profile' : e.period,
          present,
          checked: !present,
        }
      }),
  }
}

function listRows(parsed: ParsedProfile, student: StudentProfile | undefined): ListRow[] {
  const rows: ListRow[] = []
  const expRow = experienceRow(parsed, student?.experience ?? [])
  if (expRow) rows.push(expRow)
  const edu = parsed.education?.value ?? []
  if (edu.length) {
    const have = new Set((student?.education ?? []).map(eduKey))
    rows.push({
      key: 'education',
      label: 'Education',
      confidence: parsed.education!.confidence,
      items: edu.map((e, i) => {
        const present = have.has(eduKey(e))
        const years = e.startYear ? `${e.startYear}${e.endYear ? `-${e.endYear}` : ''}` : e.endYear ? String(e.endYear) : ''
        return {
          id: String(i),
          label: [e.school, e.degree ?? ''].filter((s) => s.trim()).join(' · ') || 'School without a name',
          detail: present ? 'Already on your profile' : years,
          present,
          checked: !present,
        }
      }),
    })
  }
  const strings = (key: 'certifications' | 'achievements', label: string, current: string[]) => {
    const values = parsed[key]?.value ?? []
    if (!values.length) return
    const have = new Set(current.map(lower))
    rows.push({
      key,
      label,
      confidence: parsed[key]!.confidence,
      items: values.map((v, i) => {
        const present = have.has(lower(v))
        return { id: String(i), label: v, detail: present ? 'Already on your profile' : '', present, checked: !present }
      }),
    })
  }
  strings('certifications', 'Certifications', student?.certifications ?? [])
  const projects = parsed.projects?.value ?? []
  if (projects.length) {
    const have = new Set((student?.projects ?? []).map((p) => lower(p.name)))
    rows.push({
      key: 'projects',
      label: 'Projects',
      confidence: parsed.projects!.confidence,
      items: projects.map((p, i) => {
        const present = have.has(lower(p.name))
        return { id: String(i), label: p.name, detail: present ? 'Already on your profile' : p.desc, present, checked: !present }
      }),
    })
  }
  strings('achievements', 'Achievements', student?.achievements ?? [])
  return rows
}

function languageRow(parsed: ParsedProfile, current: string[]): ListRow | null {
  const values = parsed.languages?.value ?? []
  if (!values.length) return null
  const have = new Set(current.map((c) => parseStoredLanguage(c).name.toLowerCase()))
  return {
    key: 'languages',
    label: 'Languages',
    confidence: parsed.languages!.confidence,
    items: values.map((l, i) => {
      const present = have.has(l.name.toLowerCase())
      return { id: String(i), label: formatLanguage(l), detail: present ? 'Already on your profile' : '', present, checked: !present }
    }),
  }
}

export function buildLanguagesPatch(r: ReviewState, parsed: ParsedProfile | null, current: string[]): string[] | null {
  const picked = checkedValues<Language>(r, 'languages', parsed?.languages?.value)
  if (!picked.length) return null
  const merged = mergeLanguages(current, picked)
  return merged.join('\n') === current.join('\n') ? null : merged
}

export interface BuildContext {
  role: Role
  existing: ExistingValues
  student: StudentProfile | undefined
  suggestion: CompanySuggestion | null
  languages?: string[] | null
  professional?: Professional
}

export function buildReview(parsed: ParsedProfile, ctx: BuildContext): ReviewState {
  const { role, existing, student, suggestion, professional } = ctx
  const fields: ReviewField[] = []
  const push = (key: keyof ExistingValues, label: string, value: string | undefined, confidence: Confidence | undefined) => {
    if (!value || !value.trim()) return
    const current = existing[key] ?? ''
    fields.push({ key, label, value: value.trim(), confidence: confidence ?? 'low', existing: current, choice: current ? 'keep' : 'new' })
  }

  push('name', 'Full name', parsed.fullName?.value, parsed.fullName?.confidence)
  push('jobTitle', role === 'student' ? 'Headline / target role' : 'Job title', parsed.jobTitle?.value, parsed.jobTitle?.confidence)
  const companyValue = parsed.company?.value || suggestion?.name
  const companyConfidence: Confidence | undefined = parsed.company ? parsed.company.confidence : suggestion ? 'low' : undefined
  const studentTenureUsed = role === 'student' && !(parsed.experiences?.value?.length) && !(student?.experience?.length)
  if (role !== 'student' || studentTenureUsed) {
    push('company', role === 'student' ? 'Current company' : 'Company', companyValue, companyConfidence)
  }
  if (role === 'professional') {
    push('summary', 'About / summary', parsed.summary?.value, parsed.summary?.confidence)
  }
  push('location', 'Location', parsed.location?.value, parsed.location?.confidence)
  push('skills', 'Skills', parsed.skills?.value.join(', '), parsed.skills?.confidence)

  const totalYears = role === 'professional' ? Math.round(parsed.yearsExperience?.value ?? 0) : 0
  if (totalYears > 0) {
    push('yearsTotal', 'Total experience', yearsLabel(totalYears), parsed.yearsExperience!.confidence)
  }
  if (role === 'professional') {
    const school = parsed.education?.value?.find((e) => e.school?.trim())
    push('college', 'College', school?.school, parsed.education?.confidence)
  }

  if (parsed.startDate?.value && !totalYears && (role !== 'student' || studentTenureUsed)) {
    fields.push({
      key: 'startDate',
      label: 'Started',
      value: parsed.startDate.value,
      confidence: parsed.startDate.confidence,
      existing: existing.startDate,
      choice: existing.startDate ? 'keep' : 'new',
    })
  }

  if (role !== 'recruiter') {
    const links = parsed.links?.value ?? {}
    const linkKeys = role === 'student' ? (['linkedin', 'github', 'website'] as const) : (['linkedin', 'github'] as const)
    const labels = { linkedin: 'LinkedIn', github: 'GitHub', website: 'Website' }
    for (const key of linkKeys) {
      const value = links[key]
      if (value && !sameLink(existing[key], value)) push(key, labels[key], value, parsed.links!.confidence)
    }
  }

  const lists = role === 'student' ? listRows(parsed, student) : []
  if (role === 'professional') {
    const row = experienceRow(parsed, professional?.experience ?? [])
    if (row) lists.push(row)
  }
  const currentLanguages = role === 'student' ? ctx.languages ?? student?.languages ?? [] : ctx.languages
  if (currentLanguages) {
    const row = languageRow(parsed, currentLanguages)
    if (row) lists.push(row)
  }
  return { fields, lists }
}

export function isEmptyReview(r: ReviewState): boolean {
  return !r.fields.length && !r.lists.length
}

const LIST_PREFIX = 'list:'

export function toDraftFields(r: ReviewState): ImportDraft['fields'] {
  return [
    ...r.fields.map((f) => ({ key: f.key, value: f.value, choice: f.choice })),
    ...r.lists.flatMap((row) =>
      row.items.map((i) => ({ key: `${LIST_PREFIX}${row.key}:${i.id}`, value: '', choice: (i.checked ? 'new' : 'keep') as Choice })),
    ),
  ]
}

const CHOICES: readonly Choice[] = ['keep', 'replace', 'new']

export function applyDraftFields(r: ReviewState, saved: ImportDraft['fields']): ReviewState {
  const byKey = new Map<string, { value: string; choice: Choice }>()
  for (const s of saved) {
    if (!s || typeof s.key !== 'string' || typeof s.value !== 'string' || !CHOICES.includes(s.choice)) continue
    byKey.set(s.key, { value: s.value, choice: s.choice })
  }
  const fields = r.fields.map((f) => {
    const s = byKey.get(f.key)
    if (!s) return f
    const choice: Choice = f.existing ? (s.choice === 'replace' ? 'replace' : 'keep') : 'new'
    return { ...f, value: s.value, choice }
  })
  const lists = r.lists.map((row) => ({
    ...row,
    items: row.items.map((i) => {
      const s = byKey.get(`${LIST_PREFIX}${row.key}:${i.id}`)
      return s ? { ...i, checked: s.choice !== 'keep' } : i
    }),
  }))
  return { fields, lists }
}

function picked(r: ReviewState): Map<string, string> {
  return new Map(r.fields.filter((f) => f.choice !== 'keep').map((f) => [f.key, f.value.trim()]))
}

function splitList(v: string): string[] {
  return v.split(',').map((s) => s.trim()).filter(Boolean)
}

function checkedValues<T>(r: ReviewState, key: ListKey, source: T[] | undefined): T[] {
  const row = r.lists.find((l) => l.key === key)
  if (!row || !source) return []
  return row.items.filter((i) => i.checked).map((i) => source[Number(i.id)]).filter((v): v is T => v !== undefined)
}

export function buildStudentPatch(r: ReviewState, parsed: ParsedProfile | null, student: StudentProfile): Partial<StudentProfile> {
  const byKey = picked(r)
  const patch: Partial<StudentProfile> = {}
  const name = byKey.get('name')
  if (name) patch.name = name
  const title = byKey.get('jobTitle')
  if (title) {
    patch.headline = title
    const roles = mergeStrings(student.preferredRoles ?? [], [title])
    if (roles.length !== (student.preferredRoles ?? []).length) patch.preferredRoles = roles
  }
  const location = byKey.get('location')
  if (location) patch.location = location
  if (byKey.get('linkedin') || byKey.get('github') || byKey.get('website')) {
    const links = student.links ?? { linkedin: '', github: '', website: '' }
    patch.links = {
      linkedin: byKey.get('linkedin') || links.linkedin,
      github: byKey.get('github') || links.github,
      website: byKey.get('website') || links.website,
    }
  }
  if (byKey.has('skills')) {
    const skills = splitList(byKey.get('skills')!)
    if (skills.length) patch.skills = skills
  }
  const education = checkedValues<EducationEntry>(r, 'education', parsed?.education?.value)
  if (education.length) {
    const current = student.education ?? []
    const merged = mergeEducation(current, education)
    if (merged.length !== current.length) patch.education = merged
  }

  const experiences = checkedValues<ExperienceGuess>(r, 'experiences', parsed?.experiences?.value)
  const currentExp = student.experience ?? []
  if (experiences.length) {
    const merged = mergeExperience(currentExp, experiences)
    if (merged.length !== currentExp.length) patch.experience = merged
  } else if (!currentExp.length && (byKey.get('startDate') || byKey.get('company'))) {
    const start = byKey.get('startDate')
    const years = start ? Math.max(1, Math.round(parseFloat(tenureMonths(start)) || 0)) : 0
    patch.experience = [{
      title: byKey.get('jobTitle') || 'Recent role',
      org: byKey.get('company') || '',
      period: years ? `${years} yr${years > 1 ? 's' : ''}` : '',
      desc: '',
    }]
  }

  const projects = checkedValues<ProjectGuess>(r, 'projects', parsed?.projects?.value)
  if (projects.length) {
    const merged = mergeProjects(student.projects ?? [], projects)
    if (merged.length !== (student.projects ?? []).length) patch.projects = merged
  }
  for (const key of ['certifications', 'achievements'] as const) {
    const values = checkedValues<string>(r, key, parsed?.[key]?.value)
    if (!values.length) continue
    const current = student[key] ?? []
    const merged = mergeStrings(current, values)
    if (merged.length !== current.length) patch[key] = merged
  }
  const languages = buildLanguagesPatch(r, parsed, student.languages ?? [])
  if (languages) patch.languages = languages
  return patch
}

export function buildProfessionalPatch(r: ReviewState, parsed: ParsedProfile | null = null, professional?: Professional): Partial<Professional> {
  const byKey = picked(r)
  const patch: Partial<Professional> = {}
  if (byKey.get('name')) patch.name = byKey.get('name')
  if (byKey.get('company')) patch.company = byKey.get('company')
  if (byKey.get('jobTitle')) patch.designation = byKey.get('jobTitle')
  if (byKey.get('summary')) patch.bio = byKey.get('summary')
  if (byKey.get('location')) patch.location = byKey.get('location')
  if (byKey.get('linkedin')) patch.linkedinUrl = byKey.get('linkedin')
  if (byKey.get('github')) patch.githubUrl = byKey.get('github')
  if (byKey.has('skills')) {
    const skills = splitList(byKey.get('skills')!)
    if (skills.length) patch.skills = skills
  }
  if (byKey.has('startDate')) {
    const years = parseFloat(tenureMonths(byKey.get('startDate')!)) || 0
    if (years) patch.yearsExp = Math.round(years)
  }
  if (byKey.get('yearsTotal')) {
    const years = parseInt(byKey.get('yearsTotal')!, 10)
    if (years > 0) patch.yearsExp = years
  }
  if (byKey.get('college')) patch.college = byKey.get('college')
  const experience = checkedValues<ExperienceGuess>(r, 'experiences', parsed?.experiences?.value)
  if (experience.length) patch.experience = mergeExperience(professional?.experience ?? [], experience)
  return patch
}

export function buildRecruiterPatch(r: ReviewState): Record<string, unknown> {
  const byKey = picked(r)
  const patch: Record<string, unknown> = {}
  if (byKey.get('company')) patch.company_name = byKey.get('company')
  if (byKey.get('jobTitle')) patch.job_title = byKey.get('jobTitle')
  return patch
}

export function formatResumeSize(bytes: number): string {
  const sizeKB = bytes / 1024
  return sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${Math.round(sizeKB)} KB`
}
