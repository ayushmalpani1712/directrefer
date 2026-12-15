const SEPARATORS = /\s*(?:[,;|\n\r•]|\s·\s)\s*/
const MAX_WORDS_IN_PASTED_LIST = 5
const MAX_WORDS_IN_LISTED_SKILL = 2

function tidy(value: string): string {
  return value.replace(/\s+/g, ' ').replace(/^["'[\]\s,;|]+|["'[\]\s,;|]+$/g, '').trim()
}

function splitEntry(entry: string, maxWords: number): string[] {
  const parts = entry.split(SEPARATORS).map(tidy).filter(Boolean)
  if (parts.length <= 1) return parts
  const isOneSkill = parts.some((p) => p.split(' ').length > maxWords)
  return isOneSkill ? [tidy(entry)] : parts
}

function toEntries(input: unknown): string[] {
  if (input == null) return []
  if (Array.isArray(input)) return input.filter((v): v is string => typeof v === 'string')
  if (typeof input !== 'string') return []
  const trimmed = input.trim()
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed)
      if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === 'string')
    } catch {
      return [trimmed]
    }
  }
  return [trimmed]
}

function dedupe(skills: string[]): string[] {
  const seen = new Set<string>()
  return skills.filter((skill) => {
    const key = skill.toLowerCase()
    if (!skill || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function parse(entries: string[]): string[] {
  const maxWords = entries.length === 1 ? MAX_WORDS_IN_PASTED_LIST : MAX_WORDS_IN_LISTED_SKILL
  return entries.flatMap((entry) => splitEntry(entry, maxWords))
}

export function normalizeSkills(input: unknown): string[] {
  return dedupe(parse(toEntries(input)))
}

export function mergeSkills(existing: string[], added: string | string[]): string[] {
  return dedupe([...parse(existing), ...parse(Array.isArray(added) ? added : [added])])
}
