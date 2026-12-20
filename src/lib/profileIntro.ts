export const LONG_HEADLINE = 120

export interface ProfileIntro {
  position: string
  about: string
}

function real(value?: string): string {
  const v = (value ?? '').trim()
  return v === '.' ? '' : v.replace(/^[|\s]+/, '')
}

export function profileIntro(headline: string | undefined, about: string | undefined, experience: { title?: string; org?: string }[] = []): ProfileIntro {
  const line = (headline ?? '').trim()
  const body = (about ?? '').trim()
  if (line.length <= LONG_HEADLINE) return { position: line, about: body }
  const latest = experience.find((e) => real(e.title))
  const title = latest ? real(latest.title) : ''
  const org = latest ? real(latest.org) : ''
  const position = title && org ? `${title} at ${org}` : title
  return { position, about: body && body !== line ? `${line}\n\n${body}` : line }
}
