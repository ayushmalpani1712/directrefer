import { PUBLIC_ROUTES, routeMeta } from './seo'

const BASE_URL = 'https://www.directrefer.in'
const SITE_NAME = 'Direct Refer'

export interface StaticPage {
  path: string
  file: string
  title: string
  description: string
  url: string
}

function esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function pageHtml(html: string, meta: { title: string; description: string; url: string }): string {
  const title = esc(meta.title)
  const description = esc(meta.description)
  const url = esc(meta.url)
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${description}" />`)
    .replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${title}" />`)
    .replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${description}" />`)
    .replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${title}" />`)
    .replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${description}" />`)
    .replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`)
}

export function staticPages(): StaticPage[] {
  return PUBLIC_ROUTES.filter((p) => p !== '/').map((p) => {
    const meta = routeMeta(p)
    return { path: p, file: `${p.slice(1)}/index.html`, title: `${meta.title} | ${SITE_NAME}`, description: meta.description, url: `${BASE_URL}${p}` }
  })
}
