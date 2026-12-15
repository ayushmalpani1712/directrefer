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
