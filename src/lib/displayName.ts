const tidy = (v: string | null | undefined) => (v ?? '').replace(/\s+/g, ' ').trim()

function titleWord(word: string): string {
  return word.length <= 1 ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1).toLowerCase()
}

export function displayName(value: string | null | undefined, fallback = 'Member'): string {
  const name = tidy(value)
  if (!name) return fallback
  const letters = name.replace(/[^\p{L}]/gu, '')
  const oneCase = letters.length > 1 && (letters === letters.toLowerCase() || letters === letters.toUpperCase())
  return oneCase ? name.split(' ').map(titleWord).join(' ') : name
}

export function previewText(value: string | null | undefined): string {
  return tidy(value)
}
