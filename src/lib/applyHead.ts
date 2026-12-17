export const SITE_NAME = 'DirectRefer'
export const BASE_URL = 'https://www.directrefer.in'
export const OG_IMAGE = `${BASE_URL}/og-image.png`

export interface HeadInput {
  title: string
  description: string
  robots: string
  pathname: string
}

function setTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

export function applyHead({ title, description, robots, pathname }: HeadInput) {
  const url = `${BASE_URL}${pathname}`
  document.title = title
  setTag('name', 'description', description)
  setTag('name', 'robots', robots)
  setTag('name', 'theme-color', '#0A0A0F')
  setTag('property', 'og:title', title)
  setTag('property', 'og:description', description)
  setTag('property', 'og:type', 'website')
  setTag('property', 'og:url', url)
  setTag('property', 'og:image', OG_IMAGE)
  setTag('property', 'og:site_name', SITE_NAME)
  setTag('name', 'twitter:card', 'summary_large_image')
  setTag('name', 'twitter:title', title)
  setTag('name', 'twitter:description', description)
  setTag('name', 'twitter:image', OG_IMAGE)
  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.setAttribute('rel', 'canonical')
    document.head.appendChild(canonical)
  }
  canonical.setAttribute('href', url)
}
