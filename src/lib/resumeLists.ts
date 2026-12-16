export interface Certification {
  title: string
  issuer?: string
  status?: string
}

export interface Language {
  name: string
  proficiency?: string
}

const ITEM_SPLIT = /\s*[|;•·]\s*/
const LEADING_BULLET = /^\s*[-–*▪●◦•]\s+/
const PAGE_FOOTER = /^page \d+ of \d+$/i

export function splitCertifications(lines: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const line of lines) {
    for (const raw of line.replace(LEADING_BULLET, '').split(ITEM_SPLIT)) {
      const v = raw.replace(LEADING_BULLET, '').trim()
      if (v.length < 2 || v.length > 160 || PAGE_FOOTER.test(v)) continue
      const k = v.toLowerCase()
      if (seen.has(k)) continue
      seen.add(k)
      out.push(v)
    }
  }
  return out.slice(0, 30)
}

const STATUS_RE =
  /\s*(?:[([]\s*|[-–—:,]\s*)?\b(cleared|passed|completed|certified|in[ -]progress|ongoing|pursuing|appearing|expired)\b\s*[)\]]?\s*$/i

function statusLabel(raw: string): string {
  const s = raw.toLowerCase().replace('-', ' ')
  if (s === 'ongoing' || s === 'pursuing' || s === 'appearing' || s === 'in progress') return 'In progress'
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const ISSUERS = [
  'NISM', 'NSE', 'BSE', 'NCFM', 'IIBF', 'ICAI', 'CFA Institute', 'Corporate Finance Institute', 'CFI',
  'Amazon Web Services', 'AWS', 'Google', 'Microsoft', 'Coursera', 'Udemy', 'edX', 'Cisco', 'Oracle', 'IBM',
  'Meta', 'Salesforce', 'HubSpot', 'PMI', 'Scrum Alliance', 'CompTIA', 'Red Hat', 'Linux Foundation', 'CNCF',
  'NPTEL', 'LinkedIn Learning', 'Databricks', 'Snowflake', 'Tableau', 'SAP', 'Adobe', 'Atlassian', 'ISC2',
  'ISACA', 'Infosys Springboard', 'HackerRank', 'Great Learning', 'Simplilearn',
]
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const ISSUER_WORD = new RegExp(`\\b(${ISSUERS.map(escape).join('|')})\\b`)
const TRAILING_ISSUER = new RegExp(`\\s*(?:,|\\s[-–—]\\s)\\s*(${ISSUERS.map(escape).join('|')})\\s*$`)
const ISSUED_BY = /\s*(?:[-–—,:|]\s*)?\(?\s*issued by\s+([^)]+?)\s*\)?\s*$/i

export function parseCertification(raw: string): Certification {
  let title = raw.trim()
  let status: string | undefined
  const s = title.match(STATUS_RE)
  if (s && s.index !== undefined && s.index > 0) {
    status = statusLabel(s[1])
    title = title.slice(0, s.index).trim()
  }
  let issuer: string | undefined
  const by = title.match(ISSUED_BY)
  if (by && by.index !== undefined && by.index > 0) {
    issuer = by[1].trim()
    title = title.slice(0, by.index).trim()
  } else {
    const trailing = title.match(TRAILING_ISSUER)
    if (trailing && trailing.index !== undefined && trailing.index > 0) {
      issuer = trailing[1]
      title = title.slice(0, trailing.index).trim()
    } else {
      issuer = title.match(ISSUER_WORD)?.[1]
    }
  }
  title = title.replace(/[\s,:;–—-]+$/, '').trim()
  const out: Certification = { title }
  if (issuer) out.issuer = issuer
  if (status) out.status = status
  return out
}

const SPOKEN = new Set([
  'english', 'hindi', 'bengali', 'bangla', 'marathi', 'telugu', 'tamil', 'gujarati', 'urdu', 'kannada', 'odia',
  'oriya', 'malayalam', 'punjabi', 'assamese', 'maithili', 'sanskrit', 'konkani', 'sindhi', 'nepali', 'kashmiri',
  'manipuri', 'bhojpuri', 'tulu', 'french', 'german', 'spanish', 'portuguese', 'italian', 'dutch', 'russian',
  'japanese', 'korean', 'chinese', 'mandarin', 'cantonese', 'arabic', 'persian', 'farsi', 'turkish', 'hebrew',
  'greek', 'swedish', 'norwegian', 'danish', 'finnish', 'polish', 'czech', 'indonesian', 'malay', 'thai',
  'vietnamese', 'tagalog', 'filipino', 'swahili', 'sinhala',
])

export function proficiencyLabel(raw: string | undefined): string | undefined {
  const s = (raw ?? '').toLowerCase()
  if (!s.trim()) return undefined
  if (/native|bilingual|mother tongue/.test(s)) return 'Native'
  if (/fluent/.test(s)) return 'Fluent'
  if (/professional/.test(s)) return 'Professional'
  if (/limited working|intermediate|conversational|working/.test(s)) return 'Conversational'
  if (/elementary|basic|beginner/.test(s)) return 'Basic'
  return undefined
}

const LANGUAGE_ITEM = /^([\p{L}][\p{L} ]{0,30}?)\s*(?:\(([^)]*)\)|\s[-–—:]\s*(.+)|:\s*(.+))?$/u

function titleCase(s: string): string {
  return s.replace(/\s+/g, ' ').trim().replace(/\b\p{L}/gu, (c) => c.toUpperCase())
}

function readLanguage(item: string, requireKnown: boolean): Language | null {
  const m = item.trim().match(LANGUAGE_ITEM)
  if (!m) return null
  const name = titleCase(m[1])
  const rawLevel = m[2] ?? m[3] ?? m[4]
  const proficiency = proficiencyLabel(rawLevel)
  if (requireKnown && !SPOKEN.has(name.toLowerCase()) && !proficiency) return null
  if (requireKnown && rawLevel && !proficiency && !SPOKEN.has(name.toLowerCase())) return null
  return proficiency ? { name, proficiency } : { name }
}

export function parseLanguageItems(lines: string[]): Language[] {
  const seen = new Set<string>()
  const out: Language[] = []
  for (const line of lines) {
    for (const part of line.replace(LEADING_BULLET, '').split(/\s*[,;|•·]\s*/)) {
      if (!part.trim() || PAGE_FOOTER.test(part.trim())) continue
      const lang = readLanguage(part, true)
      if (!lang) continue
      const k = lang.name.toLowerCase()
      if (seen.has(k)) continue
      seen.add(k)
      out.push(lang)
    }
  }
  return out.slice(0, 15)
}

export function formatLanguage(l: Language): string {
  return l.proficiency ? `${l.name} — ${l.proficiency}` : l.name
}

export function parseStoredLanguage(stored: string): Language {
  const text = stored.trim()
  const dash = text.match(/^(.+?)\s+[—–-]\s+(.+)$/)
  if (dash) {
    const proficiency = proficiencyLabel(dash[2]) ?? dash[2].trim()
    return { name: dash[1].trim(), proficiency }
  }
  const lang = readLanguage(text, false)
  return lang ?? { name: text }
}

export function mergeLanguages(existing: string[], incoming: Language[]): string[] {
  const out = existing.map((s) => parseStoredLanguage(s))
  for (const l of incoming) {
    const i = out.findIndex((e) => e.name.toLowerCase() === l.name.toLowerCase())
    if (i < 0) out.push(l)
    else if (!out[i].proficiency && l.proficiency) out[i] = { name: out[i].name, proficiency: l.proficiency }
  }
  return out.map(formatLanguage)
}
