import { MAX_PARSE_CHARS, parseResumeSections } from '@/lib/resumeSections'
import { normalizeResumeText } from '@/lib/resumeNormalize'
import type { Language } from '@/lib/resumeLists'
import { extractResumeLinks, type ResumeLinks } from '@/lib/resumeLinks'
import type { ExperienceGuess, ProjectGuess } from '@/lib/resumeSections'
import { isLinkedInPage, parseLinkedInPage } from '@/lib/linkedinPage'

export type Confidence = 'high' | 'low'

export interface FieldGuess<T = string> {
  value: T
  confidence: Confidence
}

export interface EducationEntry {
  school: string
  degree?: string
  startYear?: number
  endYear?: number
}

export type ParseSource = 'linkedin-pdf' | 'linkedin-page' | 'text' | 'sentence'

export interface ParsedProfile {
  source: ParseSource
  fullName?: FieldGuess
  headline?: FieldGuess
  location?: FieldGuess
  summary?: FieldGuess
  skills?: FieldGuess<string[]>
  company?: FieldGuess
  jobTitle?: FieldGuess
  startDate?: FieldGuess<string>
  yearsExperience?: FieldGuess<number>
  education?: FieldGuess<EducationEntry[]>
  contactEmail?: string
  experiences?: FieldGuess<ExperienceGuess[]>
  certifications?: FieldGuess<string[]>
  projects?: FieldGuess<ProjectGuess[]>
  achievements?: FieldGuess<string[]>
  phone?: FieldGuess
  languages?: FieldGuess<Language[]>
  links?: FieldGuess<ResumeLinks>
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  january: 1, february: 2, march: 3, april: 4, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
}

const STOP_TITLES = new Set([
  'experience', 'education', 'top skills', 'skills', 'summary', 'about',
  'contact', 'recommendations', 'licenses & certifications', 'courses',
  'projects', 'volunteer experience', 'publications', 'honors & awards',
  'languages', 'certifications', 'honors-awards',
])

const COMPANY_SUFFIXES = [
  'private limited', 'pvt ltd', 'pvt. ltd.', 'limited', 'ltd.', 'ltd',
  'incorporated', 'inc.', 'inc', 'llc', 'llp', 'corp.', 'corp',
  'co.', 'co', 'gmbh', 'plc', 's.a.', 'ag', 'private limited company',
]

export function normalizeCompanyName(raw: string): string {
  let s = raw.toLowerCase().trim()
  s = s.replace(/[.,'’&]/g, ' ')
  s = s.replace(/\s+/g, ' ').trim()
  for (const suffix of COMPANY_SUFFIXES) {
    if (s.endsWith(` ${suffix}`)) {
      s = s.slice(0, s.length - suffix.length - 1).trim()
      break
    }
  }
  return s
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
    }
    prev = cur
  }
  return prev[b.length]
}

export interface CompanyMatch {
  name: string
  exact: boolean
}

export function matchCompany(
  input: string,
  candidates: readonly string[],
): CompanyMatch | null {
  const norm = normalizeCompanyName(input)
  if (!norm || norm.length < 2) return null
  for (const c of candidates) {
    if (normalizeCompanyName(c) === norm) return { name: c, exact: true }
  }
  const tolerance = Math.max(1, Math.floor(norm.length / 5))
  let best: { name: string; dist: number } | null = null
  for (const c of candidates) {
    const cn = normalizeCompanyName(c)
    if (Math.abs(cn.length - norm.length) > tolerance) continue
    const dist = levenshtein(norm, cn)
    if (dist <= tolerance && (!best || dist < best.dist)) {
      best = { name: c, dist }
    }
  }
  return best ? { name: best.name, exact: false } : null
}

function toIsoMonth(month: number, year: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

interface DateToken {
  month?: number
  year: number
}

function parseDateToken(raw: string): DateToken | null {
  const s = raw.trim().toLowerCase()
  if (!s) return null
  const present = /^(present|current|now|till date|to date)$/.test(s)
  if (present) return { month: 12, year: 9999 }
  const my = s.match(/^([a-z]{3,9})\s+(\d{4})$/)
  if (my && MONTHS[my[1]]) return { month: MONTHS[my[1]], year: Number(my[2]) }
  const ym = s.match(/^(\d{4})\s+([a-z]{3,9})$/)
  if (ym && MONTHS[ym[2]]) return { month: MONTHS[ym[2]], year: Number(ym[1]) }
  const y = s.match(/^(\d{4})$/)
  if (y) return { year: Number(y[1]) }
  return null
}

interface DateRange {
  start?: DateToken
  end?: DateToken
  durationMonths?: number
}

const RANGE_RE = /^([A-Za-z]{3,9}\s+\d{4}|\d{4})\s*[–—-]\s*([A-Za-z]{3,9}\s+\d{4}|\d{4}|present|current|now)$/i
const DURATION_RE = /(\d+)\s*(?:yr|yrs|year|years)\s*(?:(\d+)\s*(?:mo|mos|month|months))?/i

function parseDateRange(line: string): DateRange | null {
  const cleaned = line.replace(/\s+/g, ' ').trim()
  const m = cleaned.match(RANGE_RE)
  if (!m) return null
  const start = parseDateToken(m[1])
  const end = parseDateToken(m[2])
  if (!start) return null
  const range: DateRange = { start, end: end ?? undefined }
  const dur = cleaned.match(DURATION_RE)
  if (dur) {
    const months = Number(dur[1]) * 12 + Number(dur[2] || 0)
    if (months > 0) range.durationMonths = months
  }
  return range
}

function isMonthYearLine(line: string): boolean {
  return /^(present|current|now)$/i.test(line.trim()) || !!parseDateRange(line)
}

function sectionAfter(lines: string[], name: RegExp): string[] {
  const idx = lines.findIndex((l) => name.test(l.trim()))
  if (idx < 0) return []
  return lines.slice(idx + 1)
}

function splitBlocks(lines: string[]): string[][] {
  const blocks: string[][] = []
  let cur: string[] = []
  for (const line of lines) {
    if (!line.trim()) {
      if (cur.length) blocks.push(cur)
      cur = []
    } else {
      cur.push(line)
    }
  }
  if (cur.length) blocks.push(cur)
  return blocks
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
const PHONE_RE = /(?:\+?\d{1,3}[-.\s]?)?(?:\d[-.\s]?){9,12}\d/

export function isLikelyLinkedInPdf(text: string): boolean {
  const head = text.slice(0, 4000).toLowerCase()
  return (
    /\(linkedin\)/.test(head) ||
    /^\s*linkedin\s*$/m.test(head) ||
    (head.includes('top skills') && head.includes('experience')) ||
    (/\nexperience\n/.test(head) &&
      /\neducation\n/.test(head) &&
      (/page \d+ of \d+/.test(text.toLowerCase()) || /\b\d+\s+yrs?\s+\d+\s+mos?\b/.test(head)))
  )
}

function extractContact(text: string): { email?: string; location?: string } {
  const email = text.match(EMAIL_RE)?.[0]
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  const phoneLine = lines.find((l) => PHONE_RE.test(l) && l.replace(/[^\d]/g, '').length >= 10)
  const locationLine = lines.find(
    (l) =>
      l.length < 60 &&
      /^[A-Za-z .'-]+,\s*[A-Za-z .'-]+/.test(l) &&
      !EMAIL_RE.test(l) &&
      !/\d{4}/.test(l),
  )
  void phoneLine
  return { email, location: locationLine }
}

function yearsFromRange(range: DateRange, now = new Date()): number {
  if (!range.start) return 0
  const startYear = range.start.year
  const startMonth = range.start.month ?? 1
  const end = range.end
  let endYear: number
  let endMonth: number
  if (!end || end.year === 9999) {
    endYear = now.getFullYear()
    endMonth = now.getMonth() + 1
  } else {
    endYear = end.year
    endMonth = end.month ?? 12
  }
  let months = (endYear - startYear) * 12 + (endMonth - startMonth)
  if (end && end.year !== 9999 && range.durationMonths) months = range.durationMonths
  if (months < 0) months = 0
  return Math.round((months / 12) * 10) / 10
}

interface ExperienceBlock {
  title?: string
  company?: string
  range?: DateRange
  location?: string
}

function parseExperienceBlocks(blocks: string[][]): ExperienceBlock[] {
  const out: ExperienceBlock[] = []
  for (const block of blocks) {
    const b: ExperienceBlock = {}
    const lines = block.map((l) => l.trim()).filter(Boolean)
    if (!lines.length) continue
    if (STOP_TITLES.has(lines[0].toLowerCase())) continue
    const rangeIdx = lines.findIndex((l) => isMonthYearLine(l))
    if (rangeIdx >= 0) {
      b.range = parseDateRange(lines[rangeIdx]) ?? undefined
      const before = lines.slice(0, rangeIdx).filter((l) => !isMonthYearLine(l))
      if (before.length >= 1) b.title = before[0]
      if (before.length >= 2) b.company = before.slice(1).join(' ')
      const after = lines
        .slice(rangeIdx + 1)
        .filter((l) => !DURATION_RE.test(l) && !isMonthYearLine(l))
      if (after.length) b.location = after[0]
    } else {
      b.title = lines[0]
      if (lines.length > 1) b.company = lines[1]
    }
    if (b.title || b.company) out.push(b)
  }
  return out
}

export function parseLinkedInPdfText(rawText: string): ParsedProfile {
  const text = rawText.replace(/\r/g, '')
  const lines = text.split('\n')
  const trimmed = lines.map((l) => l.trim())
  const nonEmpty = trimmed.filter(Boolean)
  const { email, location: contactLocation } = extractContact(text)

  const profile: ParsedProfile = { source: 'linkedin-pdf' }
  if (email) profile.contactEmail = email

  const mainHeading = trimmed.findIndex((l) => /^(summary|about|experience)$/i.test(l))
  const headerBlock: string[] = []
  if (mainHeading > 0) {
    let i = mainHeading - 1
    while (i >= 0 && !trimmed[i]) i--
    while (i >= 0 && trimmed[i] && !STOP_TITLES.has(trimmed[i].toLowerCase())) headerBlock.unshift(trimmed[i--])
  }
  const blockName = headerBlock[0]
  const blockNameOk =
    !!blockName && blockName.length >= 3 && blockName.length <= 60 && /^[A-Za-z][A-Za-z .'’-]+$/.test(blockName)
  const head = blockNameOk ? [blockName] : nonEmpty.slice(0, 8)
  const nameCandidate = head.find(
    (l) =>
      l.length >= 3 &&
      l.length <= 60 &&
      /^[A-Za-z][A-Za-z .'’-]+$/.test(l) &&
      !STOP_TITLES.has(l.toLowerCase()) &&
      !EMAIL_RE.test(l),
  )
  if (nameCandidate) {
    profile.fullName = { value: nameCandidate, confidence: 'high' }
  }
  if (contactLocation) {
    profile.location = { value: contactLocation, confidence: 'low' }
  }
  if (blockNameOk && headerBlock[1] && !EMAIL_RE.test(headerBlock[1])) {
    profile.headline = { value: headerBlock[1], confidence: 'low' }
  }
  const blockPlace = blockNameOk ? headerBlock.slice(2).find((l) => /^[A-Za-z .'-]+,\s*[A-Za-z .,'-]+$/.test(l)) : undefined
  if (blockPlace) profile.location = { value: blockPlace, confidence: 'low' }

  const headlineIdx = trimmed.findIndex(
    (l, i) =>
      i > 0 &&
      i < 15 &&
      /^[A-Za-z][^@\n]{10,90}$/.test(l) &&
      !/\d{4}/.test(l) &&
      !STOP_TITLES.has(l.toLowerCase()),
  )
  if (headlineIdx >= 0 && !profile.headline) {
    profile.headline = { value: trimmed[headlineIdx], confidence: 'low' }
  }

  const expSection = sectionAfter(trimmed, /^experience$/i)
  const stopIdx = expSection.findIndex((l) => /^(education|top skills|skills|licenses|courses|projects|recommendations)$/i.test(l.trim()))
  const expLines = stopIdx >= 0 ? expSection.slice(0, stopIdx) : expSection
  const blocks = parseExperienceBlocks(splitBlocks(expLines))
  const current = blocks.find((b) => !b.range?.end || b.range.end.year === 9999) ?? blocks[0]

  if (current?.company) {
    profile.company = { value: current.company, confidence: 'high' }
  }
  if (current?.title) {
    profile.jobTitle = { value: current.title, confidence: 'high' }
  }
  if (current?.range?.start) {
    profile.startDate = {
      value: toIsoMonth(current.range.start.month ?? 1, current.range.start.year),
      confidence: 'high',
    }
  }
  if (current?.location) {
    profile.location = { value: current.location, confidence: 'high' }
  }
  if (blocks.length) {
    const totalMonths = blocks.reduce((sum, b) => sum + (b.range?.durationMonths ?? 0), 0)
    const totalYears =
      totalMonths > 0
        ? Math.round((totalMonths / 12) * 10) / 10
        : Math.round(blocks.reduce((sum, b) => sum + yearsFromRange(b.range ?? {}), 0) * 10) / 10
    if (totalYears > 0) {
      profile.yearsExperience = { value: totalYears, confidence: 'low' }
    }
  }

  const skillsSection = sectionAfter(trimmed, /^(top skills|skills)$/i)
  if (skillsSection.length) {
    const stop = skillsSection.findIndex((l) =>
      /^(education|experience|recommendations|licenses|courses|projects|volunteer experience|honors|publications)$/i.test(l.trim()),
    )
    const skillLines = (stop >= 0 ? skillsSection.slice(0, stop) : skillsSection)
      .join(' ')
      .split(/[·,|•]/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 50 && !/\d{4}/.test(s))
    if (skillLines.length) {
      profile.skills = { value: Array.from(new Set(skillLines)).slice(0, 25), confidence: 'high' }
    }
  }

  const eduSection = sectionAfter(trimmed, /^education$/i)
  if (eduSection.length) {
    const stop = eduSection.findIndex((l) =>
      /^(top skills|skills|recommendations|licenses|courses|projects|volunteer experience|honors|publications)$/i.test(l.trim()),
    )
    const eduLines = (stop >= 0 ? eduSection.slice(0, stop) : eduSection)
      .filter((l) => !STOP_TITLES.has(l.toLowerCase()))
    const eduBlocks = splitBlocks(eduLines)
    const entries: EducationEntry[] = []
    for (const b of eduBlocks) {
      const lines = b.map((l) => l.trim()).filter(Boolean)
      if (!lines.length) continue
      const rangeLine = lines.find((l) => isMonthYearLine(l))
      const range = rangeLine ? parseDateRange(rangeLine) : null
      const yearLine = lines.find((l) => /^\d{4}\s*(?:–|-|—)?\s*\d{0,4}$/.test(l))
      const parenYears = lines.map((l) => l.match(/\((\d{4})\s*(?:–|-|—)?\s*(\d{4})?\)/)).find(Boolean)
      const years = yearLine?.match(/(\d{4})\s*(?:–|-|—)?\s*(\d{4})?/) ?? parenYears
      const school = lines[0]
      const degreeLine = lines.slice(1).find((l) => l !== rangeLine && l !== yearLine)
      const degree = degreeLine?.replace(/\s*[·•]?\s*\(\d{4}\s*(?:–|-|—)?\s*\d{0,4}\)\s*$/, '').trim() || undefined
      const entry: EducationEntry = { school }
      if (degree) entry.degree = degree
      if (range?.start?.year && range.start.year < 9000) entry.startYear = range.start.year
      if (range?.end?.year && range.end.year < 9000) entry.endYear = range.end.year
      if (years) {
        entry.startYear = entry.startYear ?? Number(years[1])
        if (years[2]) entry.endYear = entry.endYear ?? Number(years[2])
      }
      entries.push(entry)
    }
    if (entries.length) {
      profile.education = { value: entries.slice(0, 5), confidence: 'high' }
    }
  }

  const summarySection = sectionAfter(trimmed, /^(summary|about)$/i)
  if (summarySection.length) {
    const stop = summarySection.findIndex((l) =>
      /^(experience|education|top skills|skills|recommendations)$/i.test(l.trim()),
    )
    const summaryText = (stop >= 0 ? summarySection.slice(0, stop) : summarySection)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    if (summaryText.length >= 40) {
      profile.summary = { value: summaryText.slice(0, 900), confidence: 'high' }
    }
  }

  return profile
}

const SENTENCE_RE = /^(.+?)\s+at\s+(.+?)(?:\s*,\s*(\d+(?:\.\d+)?)\s*(?:years?|yrs?)\b)?(?:\s*,\s*(.+))?\.?$/i

export function parseOneSentence(raw: string): ParsedProfile {
  const text = raw.replace(/\s+/g, ' ').trim()
  const profile: ParsedProfile = { source: 'sentence' }
  const m = text.match(SENTENCE_RE)
  if (!m) return profile
  const title = m[1].trim().replace(/^as an?\s+/i, '')
  const company = m[2].trim().replace(/[.,;]+$/, '')
  if (title && title.length <= 90) {
    profile.jobTitle = { value: title.charAt(0).toUpperCase() + title.slice(1), confidence: 'high' }
  }
  if (company && company.length <= 90 && !/^\d/.test(company)) {
    profile.company = { value: company, confidence: 'high' }
  }
  if (m[3]) {
    const years = Number(m[3])
    if (years > 0 && years < 80) {
      profile.yearsExperience = { value: years, confidence: 'high' }
    }
  }
  if (m[4]) {
    const loc = m[4].trim()
    if (loc && loc.length <= 60) profile.location = { value: loc, confidence: 'high' }
  }
  return profile
}

const SKILL_HINT =
  /\b(skills?|technologies|stack)\b[:\s-]+([^\n.]{3,200})/i
const YEARS_RE = /\b(\d{1,2}(?:\.\d)?)\s*(?:\+)?\s*(?:years?|yrs?)\b(?:\s*(?:of|in|experience))?/i
const ROLE_AT_RE = /\b([A-Z][A-Za-z /&+-]{2,50}?)\s+at\s+([A-Z][A-Za-z0-9 .&'-]{2,60})\b/g

export function parseBioText(raw: string): ParsedProfile {
  const text = raw.replace(/\r/g, '').trim()
  const profile: ParsedProfile = { source: 'text' }
  if (!text) return profile

  profile.summary = { value: text.replace(/\s+/g, ' ').slice(0, 900), confidence: 'high' }

  const skillMatch = text.match(SKILL_HINT)
  if (skillMatch) {
    const skills = skillMatch[2]
      .split(/[,·|•]|\band\b|\s&\s|\n/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 40)
    if (skills.length) {
      profile.skills = { value: Array.from(new Set(skills)).slice(0, 25), confidence: 'high' }
    }
  }

  const yearsMatch = text.match(YEARS_RE)
  if (yearsMatch) {
    const years = Number(yearsMatch[1])
    if (years > 0 && years < 80) {
      profile.yearsExperience = { value: years, confidence: 'high' }
    }
  }

  ROLE_AT_RE.lastIndex = 0
  let first: { title: string; company: string } | null = null
  let m: RegExpExecArray | null
  while ((m = ROLE_AT_RE.exec(text)) !== null) {
    const title = m[1].trim().replace(/^(the|a|an)\s+/i, '')
    const company = m[2].trim().replace(/[.,;]+$/, '')
    if (title.length >= 3 && company.length >= 2 && !STOP_TITLES.has(title.toLowerCase())) {
      first = { title, company }
      break
    }
  }
  if (first) {
    profile.jobTitle = { value: first.title.charAt(0).toUpperCase() + first.title.slice(1), confidence: 'low' }
    profile.company = { value: first.company, confidence: 'low' }
  }

  return profile
}

function confidenceRank(c: Confidence | undefined): number {
  return c === 'high' ? 2 : c === 'low' ? 1 : 0
}

export function mergeParsed(base: ParsedProfile, incoming: ParsedProfile): ParsedProfile {
  const out: ParsedProfile = { ...base }
  const keys: (keyof ParsedProfile)[] = [
    'fullName', 'headline', 'location', 'summary', 'skills',
    'company', 'jobTitle', 'startDate', 'yearsExperience', 'education',
  ]
  for (const key of keys) {
    const a = base[key]
    const b = incoming[key]
    if (b && (!a || confidenceRank((b as FieldGuess).confidence) > confidenceRank((a as FieldGuess).confidence))) {
      ;(out as unknown as Record<string, unknown>)[key] = b
    }
  }
  if (!out.contactEmail && incoming.contactEmail) out.contactEmail = incoming.contactEmail
  return out
}

const SECTION_FALLBACK_KEYS = ['fullName', 'jobTitle', 'summary', 'skills', 'education'] as const

export function detectAndParse(text: string): ParsedProfile {
  const parsed = parseWithoutLinks(text)
  const links = extractResumeLinks(text.slice(0, MAX_PARSE_CHARS))
  return Object.keys(links).length ? { ...parsed, links: { value: links, confidence: 'high' } } : parsed
}

function parseWithoutLinks(text: string): ParsedProfile {
  const raw = text.slice(0, MAX_PARSE_CHARS)
  const trimmed = normalizeResumeText(raw)
  if (!trimmed) return { source: 'text' }
  if (isLinkedInPage(raw)) {
    const page = parseLinkedInPage(raw)
    if (page.fullName || page.experiences || page.education) return page
  }
  const footers = (raw.match(/^\s*page \d+ of \d+\s*$/gim) ?? []).join('\n')
  if (isLikelyLinkedInPdf(footers ? `${trimmed}\n${footers}` : trimmed)) {
    const linkedin = parseLinkedInPdfText(trimmed)
    const sections = parseResumeSections(trimmed, { layout: 'linkedin' })
    const out: ParsedProfile = { ...linkedin, ...sections }
    for (const key of SECTION_FALLBACK_KEYS) {
      const own = key === 'skills' ? sections.skills ?? linkedin.skills : linkedin[key]
      ;(out as unknown as Record<string, unknown>)[key] = own ?? sections[key]
      if (out[key] === undefined) delete out[key]
    }
    return out
  }
  if (trimmed.length <= 300 && /\bat\s+/i.test(trimmed) && !trimmed.includes('\n')) {
    const sentence = parseOneSentence(trimmed)
    if (sentence.company || sentence.jobTitle) return sentence
  }
  return tidyPlain({ ...parseBioText(trimmed), ...parseResumeSections(trimmed) }, trimmed)
}

const PLACE_RE = /^[A-Z][A-Za-z.'-]*(?: [A-Z][A-Za-z.'-]*){0,2}(?:,\s*[A-Z][A-Za-z.'-]*(?: [A-Z][A-Za-z.'-]*){0,2}){1,2}$/
const ROLE_WORD_RE = /\b(?:engineer|developer|manager|designer|analyst|lead|consultant|student|intern|scientist|architect|officer|specialist|executive|director|founder|recruiter|associate|head|president)\b/i
const HEADING_LINE_RE = /^(?:summary|about|profile|objective|experience|work experience|employment|education|skills|projects|certifications|languages)\b/i

export function headerLocation(text: string): string | null {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  for (const line of lines.slice(1, 8)) {
    if (HEADING_LINE_RE.test(line)) break
    for (const part of line.split(/\s*[|•·]\s*/)) {
      const piece = part.replace(/^(?:location|address|based in)\s*:?\s*/i, '').trim()
      if (piece.length <= 60 && PLACE_RE.test(piece) && !ROLE_WORD_RE.test(piece)) return piece
    }
  }
  return null
}

function tidyPlain(profile: ParsedProfile, text: string): ParsedProfile {
  const out = { ...profile }
  const company = out.company?.value.trim()
  if (out.jobTitle && company) {
    const m = out.jobTitle.value.match(/^(.+?)\s+at\s+(.+)$/i)
    if (m && m[2].trim().toLowerCase() === company.toLowerCase()) out.jobTitle = { ...out.jobTitle, value: m[1].trim() }
  }
  if (!out.location) {
    const place = headerLocation(text)
    if (place) out.location = { value: place, confidence: 'low' }
  }
  return out
}
