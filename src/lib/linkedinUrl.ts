const PROFILE_RE = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?(?:www\.)?linkedin\.com\/in\/([A-Za-z0-9\-_%]{2,100})/i
const MAX_NOTE_CHARS = 120

export function linkedInProfileUrl(text: string): string | null {
  const trimmed = text.trim()
  const m = trimmed.match(PROFILE_RE)
  if (!m || m.index === undefined) return null
  const rest = (trimmed.slice(0, m.index) + trimmed.slice(m.index + m[0].length)).replace(/[/?#][^\s]*/, '')
  if (rest.trim().length > MAX_NOTE_CHARS || /\n.*\n/.test(rest)) return null
  return `https://www.linkedin.com/in/${m[1]}`
}
