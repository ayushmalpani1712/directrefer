const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const COUNTRIES = new Set(['india', 'usa', 'united states', 'uk', 'united kingdom', 'canada', 'australia', 'germany', 'france', 'singapore', 'uae', 'united arab emirates'])

export function cleanLocationParts(...values: (string | null | undefined)[]): string[] {
  const raw = values
    .flatMap((v) => (v ?? '').split(','))
    .map((v) => v.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  const parts: string[] = []
  for (const part of raw) {
    if (!key(part) || parts.some((p) => key(p) === key(part))) continue
    parts.push(part)
  }
  return parts
    .map((part, i) => {
      let out = part
      for (const later of parts.slice(i + 1)) {
        const k = key(later)
        if (COUNTRIES.has(k) && key(out).endsWith(` ${k}`)) out = out.slice(0, out.length - later.length).replace(/[\s,-]+$/, '')
      }
      return out
    })
    .filter(Boolean)
}

export function formatLocation(...values: (string | null | undefined)[]): string {
  return cleanLocationParts(...values).join(', ')
}
