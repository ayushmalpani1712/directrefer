export type AssistAction = 'improve' | 'grammar' | 'professional' | 'concise'

export const VERB_SWAPS: Record<string, string> = {
  'worked on': 'built',
  'helped': 'supported',
  'made': 'created',
  'did': 'completed',
}

export const CASUAL_SWAPS: Record<string, string> = {
  'gonna': 'going to',
  'wanna': 'want to',
  'gotta': 'have to',
  'kinda': 'somewhat',
  'due to the fact that': 'because',
}

const FILLERS = ['basically', 'really', 'super', 'very', 'literally', 'actually', 'totally', 'honestly']

const WORDY_PHRASES: Record<string, string> = {
  'in order to': 'to',
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function swapPhrases(text: string, swaps: Record<string, string>): string {
  let out = text
  for (const [from, to] of Object.entries(swaps)) {
    out = out.replace(new RegExp(`\\b${escapeRegex(from)}\\b`, 'gi'), (match) => (
      match[0] === match[0].toUpperCase() && match[0] !== match[0].toLowerCase()
        ? to.charAt(0).toUpperCase() + to.slice(1)
        : to
    ))
  }
  return out
}

function removeFillers(text: string): string {
  const pattern = new RegExp(`\\b(?:${FILLERS.join('|')})\\b,?[ \\t]*`, 'gi')
  return text.replace(pattern, '')
}

function stripEmoji(text: string): string {
  return text.replace(/\p{Extended_Pictographic}|\u200D|\uFE0F/gu, '')
}

function looksLikeHeadline(text: string): boolean {
  if (/[|•·/@&]/.test(text)) return true
  return text.split(/\s+/).filter(Boolean).length < 4
}

function tidy(text: string, addPeriod = true): string {
  let out = stripEmoji(text)
  out = out.replace(/[ \t]+/g, ' ')
  out = out.replace(/[ \t]*\n[ \t]*/g, '\n')
  out = out.replace(/([!?])[!?]+/g, '$1')
  out = out.replace(/\.{2,}/g, '.')
  out = out.replace(/ +([,.;:!?])/g, '$1')
  out = out.replace(/,{2,}/g, ',')
  out = out.replace(/\b([A-Za-z]+)( \1\b)+/gi, '$1')
  out = out.replace(/\bi\b(?!['’])/g, 'I')
  out = out.trim()
  if (!out) return ''
  out = out.replace(/(^|[.!?]\s+|\n)(\p{Ll})/gu, (_m, lead: string, ch: string) => lead + ch.toUpperCase())
  if (addPeriod && !/[.!?]$/.test(out) && !looksLikeHeadline(out)) out += '.'
  return out
}

function fitToLength(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  const sentences = text.match(/[^.!?\n]+[.!?]+/g) ?? []
  let acc = ''
  for (const sentence of sentences) {
    const next = (acc ? acc + ' ' : '') + sentence.trim()
    if (next.length > maxLength) break
    acc = next
  }
  if (acc) return acc
  const room = Math.max(maxLength - 1, 1)
  let cut = text.slice(0, room)
  const space = cut.lastIndexOf(' ')
  if (space > room / 2) cut = cut.slice(0, space)
  cut = cut.replace(/[\s,;:\-–]+$/, '')
  return (cut + '.').slice(0, maxLength)
}

export function assist(text: string, action: AssistAction, opts?: { maxLength?: number }): string {
  if (!text || !text.trim()) return ''
  let out: string
  switch (action) {
    case 'grammar':
      out = tidy(text)
      break
    case 'improve':
      out = tidy(swapPhrases(stripEmoji(text), VERB_SWAPS))
      break
    case 'professional':
      out = tidy(removeFillers(swapPhrases(stripEmoji(text), CASUAL_SWAPS)).replace(/!/g, '.'))
      break
    case 'concise':
      out = tidy(removeFillers(swapPhrases(swapPhrases(stripEmoji(text), WORDY_PHRASES), CASUAL_SWAPS)))
      break
  }
  if (opts?.maxLength && opts.maxLength > 0) out = fitToLength(out, opts.maxLength)
  return out
}
