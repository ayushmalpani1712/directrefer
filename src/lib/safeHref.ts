export function safeHref(raw: string | null | undefined): string | undefined {
  const value = (raw ?? '').trim()
  if (!value) return undefined
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`
  try {
    const url = new URL(candidate)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch {
    return undefined
  }
}

const PROFILE_BASE = { linkedin: 'https://linkedin.com/in/', github: 'https://github.com/' } as const

export function profileLink(raw: string | null | undefined, kind: 'linkedin' | 'github' | 'web'): string | undefined {
  const value = (raw ?? '').trim()
  if (!value) return undefined
  if (kind !== 'web' && !/[.:/]/.test(value)) return PROFILE_BASE[kind] + encodeURIComponent(value)
  return safeHref(value)
}
