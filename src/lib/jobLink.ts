export const JOB_LINK_MAX_LENGTH = 2000

const NOT_A_LINK = 'Enter the full link to the job posting'
const WRONG_KIND = 'Enter a link that starts with https://'

export function parseJobLink(input: string): { url: string | null; error: string | null } {
  const raw = input.trim()
  if (!raw) return { url: null, error: null }
  const hasWebScheme = /^https?:\/\//i.test(raw)
  if (!hasWebScheme && /^[a-z][a-z0-9+.-]*:/i.test(raw)) return { url: null, error: WRONG_KIND }
  const candidate = hasWebScheme ? raw : `https://${raw}`
  if (candidate.length > JOB_LINK_MAX_LENGTH) return { url: null, error: 'That link is too long' }
  if (/[\s<>"]/.test(candidate)) return { url: null, error: NOT_A_LINK }
  try {
    const parsed = new URL(candidate)
    if (parsed.username || parsed.password) return { url: null, error: NOT_A_LINK }
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(parsed.hostname)) return { url: null, error: NOT_A_LINK }
  } catch {
    return { url: null, error: NOT_A_LINK }
  }
  return { url: candidate, error: null }
}

export function jobLinkHost(url: string | null | undefined): string {
  if (!url) return ''
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return ''
    return parsed.hostname.replace(/^www\./i, '')
  } catch {
    return ''
  }
}
