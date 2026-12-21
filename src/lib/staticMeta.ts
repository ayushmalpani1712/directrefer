import { PUBLIC_ROUTES, routeMeta } from './seo'
import { COMPANIES } from '../data/referral-seo'
import { GUIDES } from '../data/guides'
import { HELP_FAQS, LANDING_FAQS } from '../data/faqs'
import { LEGAL_UPDATED } from '../config/legal'
import { companyMeta, companyStats, type CompanyStats, type PublicJobRow, type PublicProRow, type PublicUserRow } from './companyReferral'
import { article, companyPage, faqPage, jobPostings } from './structuredData'
import type { InitialData } from './initialData'

const BASE_URL = 'https://www.directrefer.in'
const SITE_NAME = 'DirectRefer'
export const CONTENT_UPDATED = '2026-12-18'

export interface LiveData {
  pros: PublicProRow[]
  users: PublicUserRow[]
  jobs: PublicJobRow[]
  loaded: boolean
}

export const NO_LIVE_DATA: LiveData = { pros: [], users: [], jobs: [], loaded: false }

export interface StaticPage {
  path: string
  file: string
  title: string
  description: string
  url: string
  robots?: string
  jsonLd?: object[]
  lastmod?: string
  data?: InitialData
  match?: string
}

export interface PageMeta {
  title: string
  description: string
  url: string
  robots?: string
  jsonLd?: object[]
  body?: string
  match?: string
  fonts?: string[]
}

function esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function json(value: object): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

export function pageHtml(html: string, meta: PageMeta): string {
  const title = esc(meta.title)
  const description = esc(meta.description)
  const url = esc(meta.url)
  const tag = (re: RegExp, value: string) => (s: string) => s.replace(re, () => value)
  const steps = [
    tag(/<title>[^<]*<\/title>/, `<title>${title}</title>`),
    tag(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${description}" />`),
    tag(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${title}" />`),
    tag(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${description}" />`),
    tag(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`),
    tag(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${title}" />`),
    tag(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${description}" />`),
    tag(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`),
  ]
  let out = steps.reduce((s, step) => step(s), html)
  if (meta.robots) out = out.replace(/<meta name="robots" content="[^"]*" \/>/, () => `<meta name="robots" content="${esc(meta.robots as string)}" />`)
  if (meta.jsonLd?.length) {
    const scripts = meta.jsonLd.map((item) => `<script type="application/ld+json">${json(item)}</script>`).join('\n    ')
    out = out.replace('</head>', () => `  ${scripts}\n  </head>`)
  }
  if (meta.fonts?.length) {
    const links = meta.fonts.map((href) => `<link rel="preload" href="${esc(href)}" as="font" type="font/woff2" crossorigin />`).join('\n    ')
    out = out.replace('<script src="/theme-init.js">', () => `${links}\n    <script src="/theme-init.js">`)
  }
  if (meta.body !== undefined) {
    out = out
      .replace(/<html lang="en-IN"/, () => `<html lang="en-IN" data-prerender="${esc(meta.match ?? (new URL(meta.url).pathname.replace(/\/+$/, '') || '/'))}"`)
      .replace(/<div id="root"/, () => `<div id="prerender">${meta.body}</div>\n    <div id="root"`)
  }
  return out
}

export function appShellHtml(html: string): string {
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${SITE_NAME}</title>`)
    .replace(/\s*<link rel="canonical" href="[^"]*" \/>/, '')
    .replace(/\s*<meta property="og:url" content="[^"]*" \/>/, '')
}

export function statsFor(live: LiveData): Map<string, CompanyStats> {
  return new Map(COMPANIES.map((c) => [c.slug, companyStats(c, live.pros, live.users, live.jobs)]))
}

export function staticPages(live: LiveData = NO_LIVE_DATA): StaticPage[] {
  const guides = new Map(GUIDES.map((g) => [`/guides/${g.slug}`, g]))
  const fixed = PUBLIC_ROUTES.map((p): StaticPage => {
    const meta = routeMeta(p)
    const guide = guides.get(p)
    const legal = /^\/(privacy|terms|cookies)$/.test(p)
    return {
      path: p,
      file: p === '/' ? 'index.html' : `${p.slice(1)}/index.html`,
      title: p === '/' ? meta.title : `${meta.title} | ${SITE_NAME}`,
      description: meta.description,
      url: p === '/' ? `${BASE_URL}/` : `${BASE_URL}${p}`,
      lastmod: guide ? guide.updated : legal ? LEGAL_UPDATED : CONTENT_UPDATED,
      jsonLd: p === '/' ? [faqPage(LANDING_FAQS)] : p === '/help' ? [faqPage(HELP_FAQS)] : guide ? [article(guide)] : p === '/referral-jobs' ? jobPostings(live.jobs) : undefined,
      data: p === '/referral-jobs' ? { jobsLoaded: live.loaded && live.jobs.length === 0 } : undefined,
    }
  })
  const stats = statsFor(live)
  const companies = COMPANIES.map((c): StaticPage => {
    const s = stats.get(c.slug) as CompanyStats
    const meta = companyMeta(c, s)
    const title = `${meta.title} | ${SITE_NAME}`
    return {
      path: `/referral/${c.slug}`,
      file: `referral/${c.slug}/index.html`,
      title,
      description: meta.description,
      url: `${BASE_URL}/referral/${c.slug}`,
      robots: meta.noindex ? 'noindex, follow' : 'index, follow',
      lastmod: CONTENT_UPDATED,
      jsonLd: [companyPage(c, title, meta.description)],
      data: { companyStats: s },
    }
  })
  return [...fixed, ...companies]
}

export const NOT_FOUND_PAGE: StaticPage = {
  path: '/404',
  file: '404.html',
  title: `Page not found | ${SITE_NAME}`,
  description: 'This page does not exist or has moved.',
  url: `${BASE_URL}/`,
  robots: 'noindex, follow',
  match: '*',
}
