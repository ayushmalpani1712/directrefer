export interface ResumeLinks {
  linkedin?: string
  github?: string
  website?: string
}

const LINKEDIN_RE = /linkedin\.com\/in\/([A-Za-z0-9\-_%]{2,100})/i
const GITHUB_RE = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]{1,39})(?:[/?#]|$)/i
const GITHUB_RESERVED = new Set([
  'features', 'about', 'pricing', 'orgs', 'topics', 'marketplace', 'login', 'join', 'settings', 'explore', 'sponsors',
  'enterprise', 'collections', 'trending', 'issues', 'pulls', 'notifications', 'apps', 'site', 'security', 'team',
  'customer-stories', 'readme', 'events', 'search',
])
const DOMAIN_RE = /^(?:https?:\/\/)?(?:www\.)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:[/?#]\S*)?$/i
const SKIP_HOSTS = /(?:^|\.)(?:linkedin\.com|github\.com|credly\.com|coursera\.org|udemy\.com|edx\.org|nptel\.ac\.in|google\.com|youtube\.com|youtu\.be|facebook\.com|instagram\.com|twitter\.com|x\.com|wa\.me|bit\.ly|gmail\.com|outlook\.com|yahoo\.com|hotmail\.com)$/i
const PERSONAL_LABEL = /^\((?:portfolio|personal|blog|website|other)\)$/i
const COMPANY_LABEL = /^\(company\)$/i

function rejoinWrapped(text: string): string {
  return text.replace(/(\b(?:https?:\/\/)?(?:www\.)?[a-z0-9.-]+\.[a-z]{2,}\/\S*[-/])\n([A-Za-z0-9\-_%/]+)(?=\s|$)/gi, '$1$2')
}

function clean(token: string): string {
  return token.replace(/^[(<[{"'«]+|[)>\]}"'»,;:.]+$/g, '')
}

export function extractResumeLinks(text: string): ResumeLinks {
  const links: ResumeLinks = {}
  for (const line of rejoinWrapped(text.replace(/\r\n?/g, '\n')).split('\n')) {
    const tokens = line.split(/[\s|,•·]+/).filter(Boolean)
    tokens.forEach((raw, i) => {
      const token = clean(raw)
      if (!token || token.includes('@')) return
      const label = tokens[i + 1] ?? ''
      const li = token.match(LINKEDIN_RE)
      if (li) {
        links.linkedin ??= `https://www.linkedin.com/in/${li[1]}`
        return
      }
      const gh = token.match(GITHUB_RE)
      if (gh) {
        if (!GITHUB_RESERVED.has(gh[1].toLowerCase())) links.github ??= `https://github.com/${gh[1]}`
        return
      }
      if (links.website || COMPANY_LABEL.test(label)) return
      const site = token.match(DOMAIN_RE)
      if (!site || SKIP_HOSTS.test(site[1])) return
      const explicit = /^(?:https?:\/\/|www\.)/i.test(token)
      if (!explicit && !PERSONAL_LABEL.test(label)) return
      links.website = (/^https?:\/\//i.test(token) ? token : `https://${token}`).replace(/\/$/, '')
    })
  }
  return links
}
