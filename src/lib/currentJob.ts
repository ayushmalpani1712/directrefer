const CURRENT = /\b(present|current|currently|now|ongoing|till date|to date)\b/i

export interface CurrentJob {
  company: string
  title: string
}

export function currentJob(experience: { title?: string | null; org?: string | null; period?: string | null }[] | null | undefined): CurrentJob | null {
  for (const entry of experience ?? []) {
    const company = (entry.org ?? '').trim()
    const title = (entry.title ?? '').trim()
    if (company && title && CURRENT.test(entry.period ?? '')) return { company: company.slice(0, 120), title: title.slice(0, 120) }
  }
  return null
}

export function latestJob(experience: { title?: string | null; org?: string | null }[] | null | undefined): CurrentJob | null {
  const entry = (experience ?? [])[0]
  const company = (entry?.org ?? '').trim()
  const title = (entry?.title ?? '').trim()
  return company && title ? { company: company.slice(0, 120), title: title.slice(0, 120) } : null
}

export const SITE_ORIGIN = 'https://www.directrefer.in'

export function shareLinks(path: string, company: string): { url: string; text: string; linkedin: string; whatsapp: string } {
  const url = `${SITE_ORIGIN}${path}`
  const text = company
    ? `I can refer people for jobs at ${company}. Send me a request on DirectRefer. It is free.`
    : 'I can refer people for jobs at my company. Send me a request on DirectRefer. It is free.'
  return {
    url,
    text,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
  }
}
