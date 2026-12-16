import type { EducationEntry, FieldGuess, ParsedProfile } from '@/lib/profileParser'
import { parseLanguageItems, splitCertifications, type Language } from '@/lib/resumeLists'

export const MAX_PARSE_CHARS = 50_000

export interface ExperienceGuess {
  title: string
  org: string
  period: string
  desc: string
}

export interface ProjectGuess {
  name: string
  desc: string
  tags: string[]
}

type SectionKey = 'experience' | 'certifications' | 'projects' | 'achievements' | 'skills' | 'education' | 'summary' | 'languages'

const HEADINGS: Record<SectionKey, string[]> = {
  experience: [
    'experience', 'work experience', 'employment', 'professional experience', 'work history',
    'employment history', 'career history', 'relevant experience', 'industry experience',
    'internships', 'internship', 'internship experience', 'experience & internships',
  ],
  certifications: [
    'certifications', 'certification', 'licenses & certifications', 'certificates',
    'certifications & licenses', 'courses & certifications', 'certifications & courses', 'licenses',
  ],
  projects: ['projects', 'academic projects', 'personal projects', 'key projects', 'project work', 'side projects', 'selected projects'],
  achievements: [
    'achievements', 'awards', 'honors & awards', 'accomplishments', 'awards & achievements',
    'achievements & awards', 'honors', 'honours', 'awards & honors', 'key achievements', 'honors-awards',
  ],
  languages: ['languages', 'languages known', 'spoken languages', 'language proficiency', 'language skills'],
  skills: [
    'skills', 'top skills', 'technical skills', 'key skills', 'core skills', 'core competencies',
    'skills & tools', 'tools & technologies', 'technologies', 'skill set', 'skillset', 'competencies',
  ],
  education: ['education', 'academic background', 'educational qualifications', 'qualifications', 'academics', 'education & training'],
  summary: ['summary', 'professional summary', 'profile summary', 'career summary', 'about me', 'about', 'profile', 'objective', 'career objective'],
}

const OTHER_HEADINGS = [
  'contact', 'contact information', 'personal details', 'personal information',
  'courses', 'coursework', 'relevant coursework', 'publications', 'volunteer experience', 'volunteering',
  'recommendations', 'interests', 'hobbies', 'hobbies & interests', 'references', 'declaration',
  'positions of responsibility', 'extracurricular activities', 'extra curricular activities', 'links',
]

const HEADING_LOOKUP = new Map<string, SectionKey | 'other'>()
for (const key of Object.keys(HEADINGS) as SectionKey[]) {
  for (const h of HEADINGS[key]) HEADING_LOOKUP.set(h, key)
}
for (const h of OTHER_HEADINGS) {
  if (!HEADING_LOOKUP.has(h)) HEADING_LOOKUP.set(h, 'other')
}

const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const DATE_PART = `(?:${MONTH}\\.?,?\\s+|\\d{1,2}\\s?[/.]\\s?)?`
const RANGE_RE = new RegExp(
  `${DATE_PART}(?:19|20)\\d{2}\\s*(?:[-–—]|to)\\s*(?:${DATE_PART}(?:19|20)\\d{2}|present|current|now|till date|date)`,
  'i',
)
const DURATION_PAREN_RE = /\(\s*\d+\s*(?:yrs?|years?|mos?|months?)\b[^)]*\)/gi
const DURATION_RE = /\b\d+\s*(?:yrs?|years?)(?:\s+\d+\s*(?:mos?|months?))?\b|\b\d+\s*(?:mos?|months?)\b/gi
const BULLET_RE = /^\s*[-•*·▪●◦]\s+/
const PHONE_RE = /\+?\d[\d\s-]{8,14}\d/g

function headingKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')
    .replace(/\s+and\s+/g, ' & ')
    .replace(/\s+/g, ' ')
}

function headingOf(line: string): SectionKey | 'other' | null {
  if (line.length > 60) return null
  return HEADING_LOOKUP.get(headingKey(line)) ?? null
}

const INLINE_HEADING_RE = /^([^:]{3,40}):\s*(.+)$/

const LIST_SECTIONS = new Set<SectionKey>(['skills', 'languages', 'certifications', 'achievements'])
const PAGE_FOOTER = /^page \d+ of \d+$/i

function splitSections(
  lines: string[],
  linkedin = false,
): { sections: Partial<Record<SectionKey, string[]>>; firstHeading: number } {
  const out: Partial<Record<SectionKey, string[]>> = {}
  let current: SectionKey | null = null
  let firstHeading = -1
  lines.forEach((line, i) => {
    if (PAGE_FOOTER.test(line.trim())) return
    if (linkedin && !line.trim() && current && LIST_SECTIONS.has(current)) {
      current = null
      return
    }
    const h = headingOf(line)
    if (h) {
      if (firstHeading < 0) firstHeading = i
      if (h === 'other') {
        current = null
      } else {
        current = h
        out[h] = out[h] ?? []
      }
      return
    }
    const inline = line.trim().match(INLINE_HEADING_RE)
    const inlineKey = inline ? headingOf(inline[1]) : null
    if (inline && inlineKey && inlineKey !== 'other') {
      if (firstHeading < 0) firstHeading = i
      current = inlineKey
      out[inlineKey] = out[inlineKey] ?? []
      out[inlineKey]!.push(inline[2])
      return
    }
    if (current) out[current]!.push(line)
  })
  return { sections: out, firstHeading }
}

function stripBullet(line: string): string {
  return line.replace(BULLET_RE, '').trim()
}

function nonEmpty(lines: string[]): string[] {
  return lines.map((l) => l.trim()).filter(Boolean)
}

const LEGAL_SUFFIX_RE = /^(?:inc|llc|llp|ltd|limited|corp|corporation|co|plc|gmbh|pvt\.?\s*ltd|private\s+limited|pte\.?\s*ltd)\.?$/i

function splitTitleOrg(text: string): string[] {
  const parts = text
    .split(/\s+[—–|-]\s+|\s*[—–|,]\s*|\s+at\s+/)
    .map((x) => x.replace(/^[\s\-—–,|(]+|[\s\-—–,|)]+$/g, ''))
    .filter(Boolean)
  const out: string[] = []
  for (const part of parts) {
    if (out.length && LEGAL_SUFFIX_RE.test(part)) out[out.length - 1] = `${out[out.length - 1]}, ${part}`
    else out.push(part)
  }
  return out
}

const JOB_PLACE_RE = /^(?:[A-Z][\p{L} .'-]{1,40}(?:,\s*[A-Z][\p{L} .'-]{1,40}){1,3}|[A-Z][\p{L} .'-]{1,40}\s(?:Area|Region)|Remote|Hybrid|On-site)(?:\s*\((?:Remote|Hybrid|On-site)\))?$/u

function parseJobs(lines: string[], linkedin: boolean): ExperienceGuess[] {
  const rows = nonEmpty(lines)
  const jobs: ExperienceGuess[] = []
  let current: ExperienceGuess | null = null
  let descParts: string[] = []
  const flush = () => {
    if (current) {
      current.desc = descParts.join(' ').trim()
      jobs.push(current)
    }
    current = null
    descParts = []
  }
  for (let i = 0; i < rows.length; i++) {
    const line = rows[i]
    const m = BULLET_RE.test(line) ? null : line.match(RANGE_RE)
    if (!m) {
      const placeAfterDates = linkedin && i > 0 && RANGE_RE.test(rows[i - 1]) && JOB_PLACE_RE.test(line)
      if (current && !placeAfterDates) descParts.push(stripBullet(line))
      continue
    }
    const period = m[0].trim()
    const rest = line
      .replace(m[0], ' ')
      .replace(DURATION_PAREN_RE, ' ')
      .replace(DURATION_RE, ' ')
    let parts = splitTitleOrg(rest)
    if (parts.length === 0 && i > 0) {
      const usable = (j: number) => j >= 0 && !BULLET_RE.test(rows[j]) && !RANGE_RE.test(rows[j])
      if (linkedin) {
        const prev = rows.slice(Math.max(0, i - 2), i).filter((l) => !BULLET_RE.test(l) && !RANGE_RE.test(l))
        if (prev.length) {
          descParts.splice(Math.max(0, descParts.length - prev.length))
          parts = prev.length === 2 ? [prev[1], prev[0]] : prev
        }
      } else if (usable(i - 1)) {
        const one = splitTitleOrg(rows[i - 1])
        const startsBlock = i - 2 === 0 || (i - 3 >= 0 && (BULLET_RE.test(rows[i - 3]) || RANGE_RE.test(rows[i - 3])))
        const takeTwo = one.length < 2 && usable(i - 2) && (current === null ? i - 2 === 0 : startsBlock)
        if (takeTwo) {
          descParts.splice(Math.max(0, descParts.length - 2))
          parts = [rows[i - 2], rows[i - 1]]
        } else {
          descParts.splice(Math.max(0, descParts.length - 1))
          parts = one
        }
      }
    }
    flush()
    current = { title: parts[0] ?? '', org: parts[1] ?? '', period, desc: '' }
  }
  flush()
  return jobs.filter((j) => j.title || j.org)
}

function parseProjects(lines: string[]): ProjectGuess[] {
  const projects: ProjectGuess[] = []
  for (const raw of nonEmpty(lines)) {
    if (BULLET_RE.test(raw) && projects.length) {
      const last = projects[projects.length - 1]
      last.desc = `${last.desc} ${stripBullet(raw)}`.trim()
      continue
    }
    const line = stripBullet(raw)
    let tags: string[] = []
    let body = line
    const paren = body.match(/\(([^()]+)\)\s*$/)
    if (paren) {
      tags = paren[1].split(/[,;|]/).map((t) => t.trim()).filter(Boolean)
      body = body.slice(0, paren.index).trim()
    }
    const sep = body.match(/\s*(?::|\s[—–-]\s)\s*/)
    let name = body
    let desc = ''
    if (sep && sep.index !== undefined && sep.index > 0) {
      name = body.slice(0, sep.index).trim()
      desc = body.slice(sep.index + sep[0].length).trim()
    }
    if (name) projects.push({ name: name.slice(0, 120), desc, tags })
  }
  return projects.slice(0, 20)
}

function parseList(lines: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of nonEmpty(lines)) {
    const v = stripBullet(raw)
    if (v.length < 2 || v.length > 160) continue
    const k = v.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push(v)
  }
  return out.slice(0, 30)
}

function findPhone(text: string): FieldGuess | undefined {
  PHONE_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = PHONE_RE.exec(text)) !== null) {
    const value = m[0].trim()
    const digits = value.replace(/\D/g, '')
    if (digits.length < 10 || digits.length > 15) continue
    const groups = value.split(/[\s-]+/).filter(Boolean)
    if (groups.every((g) => /^(?:19|20)\d{2}$/.test(g))) continue
    const lineStart = text.lastIndexOf('\n', m.index) + 1
    const lineEndRaw = text.indexOf('\n', m.index)
    const line = text.slice(lineStart, lineEndRaw < 0 ? undefined : lineEndRaw).trim()
    return { value, confidence: line === value ? 'high' : 'low' }
  }
  return undefined
}

const SKILL_LABEL_RE = /^[^:]{2,30}:\s*/

const LANGUAGE_LABEL_RE = /^(?:spoken\s+)?languages?(?:\s+known)?\s*:\s*(.+)$/i

function pullSpokenLanguages(lines: string[]): { rest: string[]; languages: Language[] } {
  const rest: string[] = []
  const languages: Language[] = []
  for (const raw of lines) {
    const m = stripBullet(raw).match(LANGUAGE_LABEL_RE)
    const found = m ? parseLanguageItems([m[1]]) : []
    if (found.length) languages.push(...found)
    else rest.push(raw)
  }
  return { rest, languages }
}

function parseSkills(lines: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of nonEmpty(lines)) {
    const line = stripBullet(raw).replace(SKILL_LABEL_RE, '')
    for (const part of line.split(/\s*[,;|•·]\s*/)) {
      const v = part.trim().replace(/\.$/, '')
      if (!v || v.length > 40 || !/[\p{L}\p{N}]/u.test(v)) continue
      const k = v.toLowerCase()
      if (seen.has(k)) continue
      seen.add(k)
      out.push(v)
    }
  }
  return out.slice(0, 30)
}

const SCHOOL_RE = /\b(?:universit\w*|college|institute|school|academy|polytechnic|vidyalaya|iit|nit|iiit|bits)\b/i
const DEGREE_RE =
  /\b(?:b\.?\s?tech|m\.?\s?tech|b\.?\s?sc|m\.?\s?sc|bca|mca|mba|bba|b\.?\s?com|m\.?\s?com|ph\.?\s?d|bachelor\w*|master\w*|diploma|associate\w*|class\s*(?:x|xii|10|12)|1[02]th|hsc|ssc)\b|\b[BM]\.E\.?(?=\s|,|$)/i
const YEAR_RE = /\b(?:19|20)\d{2}\b/g

function parseEducation(lines: string[]): EducationEntry[] {
  const out: EducationEntry[] = []
  let cur: EducationEntry | null = null
  const flush = () => {
    if (cur?.school) out.push(cur)
    cur = null
  }
  for (const raw of nonEmpty(lines)) {
    const line = stripBullet(raw)
    const years = (line.match(YEAR_RE) ?? []).map(Number)
    const parts = line
      .replace(YEAR_RE, ' ')
      .split(/\s*[|,;—–()]\s*|\s+-\s+/)
      .map((x) => x.replace(/^[\s\-:]+|[\s\-:]+$/g, '').trim())
      .filter((x) => x.length > 1)
    const school = parts.find((x) => SCHOOL_RE.test(x))
    const degree = parts.find((x) => x !== school && DEGREE_RE.test(x))
    if (school) {
      if (cur?.school) flush()
      cur = cur ?? { school: '' }
      cur.school = school
    }
    if (degree) {
      if (cur?.degree && cur.school) flush()
      cur = cur ?? { school: '' }
      cur.degree = degree
    }
    if (years.length && cur) {
      const lo = Math.min(...years)
      const hi = Math.max(...years)
      if (lo !== hi) cur.startYear = lo
      cur.endYear = hi
    }
  }
  flush()
  return out.slice(0, 5)
}

const NAME_RE = /^[\p{L}][\p{L}.'’-]*(?:\s[\p{L}][\p{L}.'’-]*){1,3}$/u
const CONTACT_RE = /@|https?:|www\.|linkedin\.com|github\.com/i
const PLACE_RE = /^[\p{L} .'-]+,\s*[\p{L} .'-]+$/u

function parseHeader(lines: string[]): { fullName?: string; headline?: string } {
  const rows = nonEmpty(lines).slice(0, 6)
  const nameIdx = rows.findIndex((l) => l.length <= 40 && NAME_RE.test(l))
  if (nameIdx < 0) return {}
  const headline = rows
    .slice(nameIdx + 1)
    .find(
      (l) =>
        l.length >= 4 &&
        l.length <= 100 &&
        !CONTACT_RE.test(l) &&
        l.replace(/\D/g, '').length < 7 &&
        !PLACE_RE.test(l),
    )
  return { fullName: rows[nameIdx], headline }
}

export type ResumeSections = Pick<
  ParsedProfile,
  | 'experiences' | 'certifications' | 'projects' | 'achievements' | 'phone'
  | 'skills' | 'education' | 'summary' | 'fullName' | 'jobTitle' | 'languages'
>

export function parseResumeSections(text: string, opts?: { layout?: 'linkedin' | 'plain' }): ResumeSections {
  const out: ResumeSections = {}
  const lines = text.slice(0, MAX_PARSE_CHARS).replace(/\r/g, '').split('\n')
  const { sections, firstHeading } = splitSections(lines, opts?.layout === 'linkedin')

  if (firstHeading > 0) {
    const header = parseHeader(lines.slice(0, firstHeading))
    if (header.fullName) out.fullName = { value: header.fullName, confidence: 'low' }
    if (header.headline) out.jobTitle = { value: header.headline, confidence: 'low' }
  }
  if (sections.summary) {
    const v = nonEmpty(sections.summary).map(stripBullet).join(' ').slice(0, 900)
    if (v) out.summary = { value: v, confidence: 'high' }
  }
  const languages: Language[] = []
  const skillLines: string[] = []
  if (sections.skills) {
    const pulled = pullSpokenLanguages(sections.skills)
    languages.push(...pulled.languages)
    skillLines.push(...pulled.rest)
  }
  if (sections.languages) {
    const found = parseLanguageItems(sections.languages)
    if (found.length) languages.push(...found)
    else skillLines.push(...sections.languages)
  }
  if (skillLines.length) {
    const v = parseSkills(skillLines)
    if (v.length) out.skills = { value: v, confidence: 'high' }
  }
  if (languages.length) {
    const seen = new Set<string>()
    const unique = languages.filter((l) => (seen.has(l.name.toLowerCase()) ? false : (seen.add(l.name.toLowerCase()), true)))
    out.languages = { value: unique, confidence: 'high' }
  }
  if (sections.education) {
    const v = parseEducation(sections.education)
    if (v.length) out.education = { value: v, confidence: 'low' }
  }

  if (sections.experience) {
    const jobs = parseJobs(sections.experience, opts?.layout === 'linkedin')
    if (jobs.length) out.experiences = { value: jobs.slice(0, 15), confidence: 'high' }
  }
  if (sections.certifications) {
    const v = splitCertifications(sections.certifications)
    if (v.length) out.certifications = { value: v, confidence: 'high' }
  }
  if (sections.projects) {
    const v = parseProjects(sections.projects)
    if (v.length) out.projects = { value: v, confidence: 'high' }
  }
  if (sections.achievements) {
    const v = parseList(sections.achievements)
    if (v.length) out.achievements = { value: v, confidence: 'high' }
  }
  const phone = findPhone(lines.join('\n'))
  if (phone) out.phone = phone
  return out
}

export function mergeExperience(existing: ExperienceGuess[], incoming: ExperienceGuess[]): ExperienceGuess[] {
  const key = (e: ExperienceGuess) => `${(e.title ?? '').trim().toLowerCase()}|${(e.org ?? '').trim().toLowerCase()}`
  const seen = new Set(existing.map(key))
  const out = [...existing]
  for (const e of incoming) {
    const k = key(e)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(e)
  }
  return out
}

export function mergeStrings(existing: string[], incoming: string[]): string[] {
  const seen = new Set(existing.map((s) => s.trim().toLowerCase()))
  const out = [...existing]
  for (const s of incoming) {
    const k = s.trim().toLowerCase()
    if (!k || seen.has(k)) continue
    seen.add(k)
    out.push(s)
  }
  return out
}
