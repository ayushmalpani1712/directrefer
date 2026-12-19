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

const GENERIC_LABELS = new Set([
  'www', 'careers', 'career', 'jobs', 'job', 'apply', 'boards', 'board', 'hire', 'hiring', 'recruiting', 'work', 'team',
  'com', 'co', 'in', 'io', 'org', 'net', 'ai', 'app', 'dev', 'us', 'uk', 'eu', 'global', 'en',
  'myworkdayjobs', 'myworkdaysite', 'workday', 'taleo', 'icims', 'successfactors', 'oraclecloud', 'darwinbox', 'keka', 'zohorecruit',
])
const PATH_COMPANY_HOSTS = ['greenhouse.io', 'lever.co', 'ashbyhq.com', 'workable.com', 'smartrecruiters.com']
const JOB_BOARD_HOSTS = ['linkedin.com', 'naukri.com', 'indeed.com', 'glassdoor.com', 'glassdoor.co.in', 'instahyre.com', 'wellfound.com', 'foundit.in', 'shine.com', 'internshala.com', 'cutshort.io', 'hirist.tech']

const normalise = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
const hostIs = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`)

export function looksLikeJobLink(input: string): boolean {
  const raw = input.trim()
  if (!raw || /\s/.test(raw)) return false
  if (/^https?:\/\//i.test(raw)) return parseJobLink(raw).url !== null
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(raw) || /^www\.[a-z0-9-]+\.[a-z]{2,}/i.test(raw)
}

export function companyTokensFromJobLink(input: string): string[] {
  const { url } = parseJobLink(input)
  if (!url) return []
  const parsed = new URL(url)
  const host = parsed.hostname.toLowerCase()
  if (JOB_BOARD_HOSTS.some((domain) => hostIs(host, domain))) return []
  if (PATH_COMPANY_HOSTS.some((domain) => hostIs(host, domain))) {
    const first = normalise(parsed.pathname.split('/').filter(Boolean)[0] ?? '')
    return first ? [first] : []
  }
  const tokens = host.split('.').filter((label) => !GENERIC_LABELS.has(label) && !/^wd\d+$/.test(label)).map(normalise).filter((label) => label.length >= 3)
  return [...new Set(tokens)]
}

export function companyMatchesJobLink(company: string, input: string): boolean {
  const name = normalise(company)
  if (name.length < 3) return false
  return companyTokensFromJobLink(input).some((token) => token === name || name.startsWith(token) || token.startsWith(name))
}
