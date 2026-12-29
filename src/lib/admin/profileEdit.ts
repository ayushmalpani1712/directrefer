import { supabase } from '@/lib/supabase'
import { logAdminAction } from '@/lib/log'

export type FieldKind = 'text' | 'long' | 'lines' | 'number' | 'switch' | 'select' | 'rows'

export interface RowField {
  key: string
  label: string
  kind?: 'text' | 'long' | 'tags'
}

export interface FieldDef {
  key: string
  label: string
  kind: FieldKind
  hint?: string
  wide?: boolean
  required?: boolean
  keepEmpty?: boolean
  min?: number
  max?: number
  options?: { value: string; label: string }[]
  rows?: RowField[]
  rowName?: string
}

export interface RowValue {
  values: Record<string, string>
  extra: Record<string, unknown>
}

export type FormValue = string | boolean | RowValue[]
export type FormState = Record<string, FormValue>
export type DbRow = Record<string, unknown>

const EXPERIENCE_ROWS: RowField[] = [
  { key: 'title', label: 'Job title' },
  { key: 'org', label: 'Company' },
  { key: 'period', label: 'Dates' },
  { key: 'desc', label: 'What they did', kind: 'long' },
]

export const ACCOUNT_FIELDS: FieldDef[] = [
  { key: 'full_name', label: 'Full name', kind: 'text', required: true },
  { key: 'mobile', label: 'Phone', kind: 'text' },
  { key: 'city', label: 'City', kind: 'text' },
  { key: 'state', label: 'State', kind: 'text' },
  { key: 'country', label: 'Country', kind: 'text' },
  { key: 'linkedin', label: 'LinkedIn link', kind: 'text' },
  {
    key: 'role', label: 'Account type', kind: 'select', hint: 'Changing this moves the person to a different side of the site.',
    options: [
      { value: 'job_seeker', label: 'Personal' },
      { value: 'professional', label: 'Personal (older professional account)' },
      { value: 'recruiter', label: 'Recruiter' },
      { value: 'admin', label: 'Admin' },
    ],
  },
  {
    key: 'status', label: 'Account status', kind: 'select',
    options: [
      { value: 'active', label: 'Active' },
      { value: 'suspended', label: 'Suspended' },
      { value: 'deactivated', label: 'Deactivated' },
    ],
  },
  { key: 'verified', label: 'Verified tick', kind: 'switch', hint: 'Shows the verified tick on their profile.' },
]

export const SEEKER_FIELDS: FieldDef[] = [
  { key: 'headline', label: 'Headline', kind: 'text', wide: true },
  { key: 'bio', label: 'About', kind: 'long', wide: true },
  { key: 'preferred_role', label: 'Roles they want', kind: 'text', hint: 'Separate with commas.' },
  { key: 'preferred_location', label: 'Where they want to work', kind: 'text' },
  { key: 'preferred_companies', label: 'Companies they want', kind: 'lines', hint: 'One per line.' },
  { key: 'career_interests', label: 'Career interests', kind: 'lines', hint: 'One per line.' },
  { key: 'expected_salary', label: 'Expected salary', kind: 'text' },
  { key: 'notice_period', label: 'Notice period', kind: 'text' },
  { key: 'work_preference', label: 'Work preference', kind: 'text', hint: 'For example remote, hybrid or on-site.' },
  { key: 'why_me', label: 'Why they are a good fit', kind: 'long', wide: true },
  { key: 'skills', label: 'Skills', kind: 'lines', hint: 'One per line.', keepEmpty: true },
  { key: 'languages', label: 'Languages', kind: 'lines', hint: 'One per line.' },
  { key: 'experience', label: 'Work experience', kind: 'rows', wide: true, rows: EXPERIENCE_ROWS, rowName: 'job' },
  {
    key: 'education', label: 'Education', kind: 'rows', wide: true, rowName: 'course',
    rows: [
      { key: 'school', label: 'School or college' },
      { key: 'degree', label: 'Degree' },
      { key: 'period', label: 'Dates' },
      { key: 'detail', label: 'Details', kind: 'long' },
    ],
  },
  {
    key: 'projects', label: 'Projects', kind: 'rows', wide: true, rowName: 'project',
    rows: [
      { key: 'name', label: 'Project name' },
      { key: 'tags', label: 'Tags, separated by commas', kind: 'tags' },
      { key: 'desc', label: 'What it is', kind: 'long' },
    ],
  },
  { key: 'certifications', label: 'Certifications', kind: 'lines', hint: 'One per line.' },
  { key: 'achievements', label: 'Achievements', kind: 'lines', hint: 'One per line.' },
  { key: 'portfolio_url', label: 'Portfolio link', kind: 'text' },
  { key: 'github_url', label: 'GitHub link', kind: 'text' },
  { key: 'website', label: 'Website', kind: 'text' },
  { key: 'is_open_to_work', label: 'Open to opportunities', kind: 'switch', hint: 'When on, people who give referrals can find this person.' },
]

export const WORK_FIELDS: FieldDef[] = [
  { key: 'company_name', label: 'Company', kind: 'text', keepEmpty: true, hint: 'Changing the company removes their work email badge if it no longer matches.' },
  { key: 'job_title', label: 'Job title', kind: 'text', keepEmpty: true },
  { key: 'department', label: 'Department or industry', kind: 'text' },
  { key: 'years_experience', label: 'Years of experience', kind: 'number', min: 0, max: 60, keepEmpty: true },
  { key: 'bio', label: 'About', kind: 'long', wide: true },
  { key: 'referral_policy', label: 'Their referral rules', kind: 'long', wide: true },
  { key: 'referral_capacity', label: 'Referrals per month', kind: 'number', min: 1, max: 20, required: true },
  { key: 'college', label: 'College', kind: 'text' },
  { key: 'skills', label: 'Skills', kind: 'lines', hint: 'One per line.', keepEmpty: true },
  { key: 'open_positions', label: 'Roles they can refer for', kind: 'lines', hint: 'One per line.', keepEmpty: true },
  { key: 'languages', label: 'Languages', kind: 'lines', hint: 'One per line.', keepEmpty: true },
  { key: 'experience', label: 'Work experience', kind: 'rows', wide: true, rows: EXPERIENCE_ROWS, rowName: 'job', keepEmpty: true },
  { key: 'github_url', label: 'GitHub link', kind: 'text' },
  { key: 'hide_company', label: 'Hide company name', kind: 'switch' },
  { key: 'open_for_referrals', label: 'Takes referral requests', kind: 'switch', hint: 'Only stays on when company and job title are filled in.' },
  { key: 'show_on_find', label: 'Listed in search', kind: 'switch', hint: 'Only stays on when company and job title are filled in.' },
]

function asText(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)
  return ''
}

function asList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  if (typeof value === 'string' && value.trim().startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(value)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

function toRow(def: FieldDef, item: unknown): RowValue {
  const source = item && typeof item === 'object' && !Array.isArray(item) ? (item as Record<string, unknown>) : {}
  const values: Record<string, string> = {}
  const extra: Record<string, unknown> = {}
  const known = new Set((def.rows ?? []).map((r) => r.key))
  for (const field of def.rows ?? []) {
    const raw = source[field.key]
    values[field.key] = field.kind === 'tags' ? asList(raw).filter((t): t is string => typeof t === 'string').join(', ') : asText(raw)
  }
  for (const [key, value] of Object.entries(source)) {
    if (!known.has(key)) extra[key] = value
  }
  return { values, extra }
}

export function emptyRow(def: FieldDef): RowValue {
  return toRow(def, {})
}

export function toForm(defs: FieldDef[], row: DbRow | null): FormState {
  const form: FormState = {}
  for (const def of defs) {
    const raw = row?.[def.key]
    if (def.kind === 'switch') form[def.key] = raw === true
    else if (def.kind === 'lines') form[def.key] = asList(raw).filter((v): v is string => typeof v === 'string').join('\n')
    else if (def.kind === 'rows') form[def.key] = asList(raw).map((item) => toRow(def, item))
    else form[def.key] = asText(raw)
  }
  return form
}

function toDbValue(def: FieldDef, value: FormValue | undefined): unknown {
  if (def.kind === 'switch') return value === true
  if (def.kind === 'rows') {
    const rows = Array.isArray(value) ? value : []
    return rows
      .filter((row) => Object.values(row.values).some((v) => v.trim() !== ''))
      .map((row) => {
        const out: Record<string, unknown> = { ...row.extra }
        for (const field of def.rows ?? []) {
          const text = (row.values[field.key] ?? '').trim()
          out[field.key] = field.kind === 'tags' ? text.split(',').map((t) => t.trim()).filter(Boolean) : text
        }
        return out
      })
  }
  const text = typeof value === 'string' ? value : ''
  if (def.kind === 'lines') {
    const seen = new Set<string>()
    return text.split(/\r?\n/).map((line) => line.trim()).filter((line) => {
      if (!line || seen.has(line.toLowerCase())) return false
      seen.add(line.toLowerCase())
      return true
    })
  }
  if (def.kind === 'number') {
    const trimmed = text.trim()
    if (trimmed === '') return def.keepEmpty ? 0 : null
    return Number(trimmed)
  }
  const trimmed = text.trim()
  if (trimmed === '') return def.keepEmpty ? '' : null
  return trimmed
}

export function toPatch(defs: FieldDef[], before: FormState, after: FormState): DbRow {
  const patch: DbRow = {}
  for (const def of defs) {
    const was = toDbValue(def, before[def.key])
    const now = toDbValue(def, after[def.key])
    if (JSON.stringify(was) !== JSON.stringify(now)) patch[def.key] = now
  }
  return patch
}

export function changedLabels(defs: FieldDef[], patch: DbRow): string[] {
  return defs.filter((def) => def.key in patch).map((def) => def.label)
}

export function findProblem(defs: FieldDef[], form: FormState): string | null {
  for (const def of defs) {
    const value = form[def.key]
    const text = typeof value === 'string' ? value.trim() : ''
    if (def.required && def.kind !== 'switch' && def.kind !== 'rows' && text === '') return `${def.label} cannot be empty.`
    if (def.kind === 'number' && text !== '') {
      const n = Number(text)
      if (!Number.isInteger(n)) return `${def.label} must be a whole number.`
      if (def.min !== undefined && n < def.min) return `${def.label} must be ${def.min} or more.`
      if (def.max !== undefined && n > def.max) return `${def.label} must be ${def.max} or less.`
    }
    if (def.kind === 'rows' && Array.isArray(value) && value.length > 30) return `${def.label} can have at most 30 entries.`
  }
  return null
}

export function withSeekerExtras(patch: DbRow): DbRow {
  if (!Array.isArray(patch.education)) return patch
  const first = (patch.education[0] ?? null) as Record<string, unknown> | null
  const school = typeof first?.school === 'string' && first.school ? first.school : null
  const degree = typeof first?.degree === 'string' && first.degree ? first.degree : null
  const out: DbRow = { ...patch, college: school, qualification: degree }
  const year = typeof first?.period === 'string' ? (first.period.match(/(?:19|20)\d{2}(?!.*(?:19|20)\d{2})/)?.[0] ?? null) : null
  if (year) out.graduation_year = Number(year)
  return out
}

export interface ProfileForEdit {
  account: DbRow
  seeker: DbRow | null
  work: DbRow | null
  resumeName: string | null
}

const ACCOUNT_READ = 'id, full_name, email, mobile, role, city, state, country, linkedin, status, verified, created_at, last_login_at, deleted_at'
const SEEKER_READ = ['user_id', 'deleted_at', 'resume_name', ...SEEKER_FIELDS.map((f) => f.key)].join(', ')
const WORK_READ = ['user_id', 'deleted_at', ...WORK_FIELDS.map((f) => f.key)].join(', ')

export async function fetchProfileForEdit(userId: string): Promise<ProfileForEdit | null> {
  const [account, seeker, work] = await Promise.all([
    supabase.from('admin_users').select(ACCOUNT_READ).eq('id', userId).maybeSingle(),
    supabase.from('profiles_job_seeker').select(SEEKER_READ).eq('user_id', userId).maybeSingle(),
    supabase.from('profiles_professional').select(WORK_READ).eq('user_id', userId).maybeSingle(),
  ])
  if (account.error || !account.data) return null
  const seekerRow = (seeker.data ?? null) as DbRow | null
  return {
    account: account.data as DbRow,
    seeker: seekerRow,
    work: (work.data ?? null) as DbRow | null,
    resumeName: typeof seekerRow?.resume_name === 'string' ? seekerRow.resume_name : null,
  }
}

export type EditPart = 'account' | 'seeker' | 'work'

export interface ProfileEdit {
  account: DbRow
  seeker: DbRow
  work: DbRow
  seekerExists: boolean
  workExists: boolean
}

export interface SaveResult {
  saved: EditPart[]
  failed: EditPart[]
}

async function writeSection(table: 'profiles_job_seeker' | 'profiles_professional', userId: string, patch: DbRow, exists: boolean, startWith: DbRow): Promise<boolean> {
  try {
    const query = exists
      ? supabase.from(table).update(patch).eq('user_id', userId)
      : supabase.from(table).insert({ user_id: userId, ...startWith, ...patch })
    const { data, error } = await query.select('user_id')
    return !error && (data?.length ?? 0) > 0
  } catch {
    return false
  }
}

export async function saveProfileEdit(userId: string, edit: ProfileEdit): Promise<SaveResult> {
  const result: SaveResult = { saved: [], failed: [] }
  const note = (part: EditPart, ok: boolean) => { (ok ? result.saved : result.failed).push(part) }

  if (Object.keys(edit.account).length > 0) {
    try {
      const { data, error } = await supabase.from('users').update(edit.account).eq('id', userId).select('id')
      note('account', !error && (data?.length ?? 0) > 0)
    } catch {
      note('account', false)
    }
  }
  if (Object.keys(edit.seeker).length > 0) {
    note('seeker', await writeSection('profiles_job_seeker', userId, withSeekerExtras(edit.seeker), edit.seekerExists, { is_open_to_work: false }))
  }
  if (Object.keys(edit.work).length > 0) {
    note('work', await writeSection('profiles_professional', userId, edit.work, edit.workExists, { open_for_referrals: false, show_on_find: false }))
  }

  if (result.saved.length > 0) {
    const fields = [
      ...(result.saved.includes('account') ? Object.keys(edit.account).map((k) => `account.${k}`) : []),
      ...(result.saved.includes('seeker') ? Object.keys(edit.seeker).map((k) => `looking.${k}`) : []),
      ...(result.saved.includes('work') ? Object.keys(edit.work).map((k) => `work.${k}`) : []),
    ]
    await logAdminAction('edited_profile', userId, { fields: fields.join(', ') })
  }
  return result
}
