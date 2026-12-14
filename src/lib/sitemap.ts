import { PUBLIC_ROUTES } from './seo'
import { COMPANIES } from '../data/referral-seo'

export interface SitemapEntry {
  path: string
  priority: string
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly'
}

export interface ProfileRow {
  id?: string
  slug: string | null
  full_name: string | null
}

export function isTestAccount(name: string | null | undefined): boolean {
  return /^(e2e|qa|test)\b/i.test((name ?? '').trim())
}

function priorityFor(path: string): Pick<SitemapEntry, 'priority' | 'changefreq'> {
  if (path === '/') return { priority: '1.0', changefreq: 'weekly' }
  if (path === '/referral-jobs') return { priority: '0.9', changefreq: 'daily' }
  if (/^\/(privacy|terms|cookies)$/.test(path)) return { priority: '0.3', changefreq: 'yearly' }
  if (path.startsWith('/guides') || path.startsWith('/for/')) return { priority: '0.7', changefreq: 'monthly' }
  return { priority: '0.6', changefreq: 'monthly' }
}

export function sitemapEntries(profiles: ProfileRow[]): SitemapEntry[] {
  const seen = new Set<string>()
  const out: SitemapEntry[] = []
  const add = (entry: SitemapEntry) => {
    if (seen.has(entry.path)) return
    seen.add(entry.path)
    out.push(entry)
  }
  for (const path of PUBLIC_ROUTES) add({ path, ...priorityFor(path) })
  for (const c of COMPANIES) add({ path: `/referral/${c.slug}`, priority: '0.6', changefreq: 'monthly' })
  for (const p of profiles) {
    if (isTestAccount(p.full_name)) continue
    const id = p.slug || p.id
    if (id) add({ path: `/professionals/${encodeURIComponent(id)}`, priority: '0.5', changefreq: 'weekly' })
  }
  return out
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

export function buildSitemap(entries: SitemapEntry[], baseUrl: string): string {
  const urls = entries.map((e) => `  <url>\n    <loc>${esc(baseUrl + e.path)}</loc>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}
