import { describe, it, expect } from 'vitest'
import { appShellHtml, pageHtml, staticPages } from './staticMeta'

const HTML = `<html><head>
<meta name="description" content="home desc" />
<meta property="og:title" content="Home title" />
<meta property="og:description" content="home og" />
<meta property="og:url" content="https://www.directrefer.in" />
<meta name="twitter:title" content="Home title" />
<meta name="twitter:description" content="home tw" />
<link rel="canonical" href="https://www.directrefer.in" />
<title>Home title</title>
</head><body></body></html>`

describe('pageHtml', () => {
  it('puts the page title, description and address into every head tag', () => {
    const out = pageHtml(HTML, { title: 'About Us | DirectRefer', description: 'Who we are', url: 'https://www.directrefer.in/about' })
    expect(out).toContain('<title>About Us | DirectRefer</title>')
    expect(out).toContain('<meta name="description" content="Who we are" />')
    expect(out).toContain('<meta property="og:title" content="About Us | DirectRefer" />')
    expect(out).toContain('<meta property="og:description" content="Who we are" />')
    expect(out).toContain('<meta property="og:url" content="https://www.directrefer.in/about" />')
    expect(out).toContain('<meta name="twitter:title" content="About Us | DirectRefer" />')
    expect(out).toContain('<meta name="twitter:description" content="Who we are" />')
    expect(out).toContain('<link rel="canonical" href="https://www.directrefer.in/about" />')
    expect(out).not.toContain('Home title')
  })

  it('escapes quotes and angle brackets', () => {
    const out = pageHtml(HTML, { title: 'A "quoted" <b>', description: 'x & y', url: 'https://www.directrefer.in/a' })
    expect(out).toContain('<title>A &quot;quoted&quot; &lt;b&gt;</title>')
    expect(out).toContain('content="x &amp; y"')
  })
})

describe('pageHtml with a page body', () => {
  const SHELL = HTML.replace('<html>', '<html lang="en-IN">').replace('<head>', '<head>\n<meta name="robots" content="index, follow" />\n<script src="/theme-init.js"></script>').replace('<body></body>', '<body><div id="root"></div></body>')

  it('puts the page content before the app root and marks which address it belongs to', () => {
    const out = pageHtml(SHELL, { title: 'T', description: 'D', url: 'https://www.directrefer.in/about', body: '<h1>About $1 us</h1>' })
    expect(out).toContain('<html lang="en-IN" data-prerender="/about">')
    expect(out).toContain('<div id="prerender"><h1>About $1 us</h1></div>')
    expect(out.indexOf('id="prerender"')).toBeLessThan(out.indexOf('id="root"'))
  })

  it('preloads the fonts of the first screen so the text does not jump', () => {
    const out = pageHtml(SHELL, { title: 'T', description: 'D', url: 'https://www.directrefer.in/a', body: '', fonts: ['/assets/inter-latin-400-normal-abc.woff2'] })
    expect(out).toContain('<link rel="preload" href="/assets/inter-latin-400-normal-abc.woff2" as="font" type="font/woff2" crossorigin />')
    expect(out.indexOf('rel="preload"')).toBeLessThan(out.indexOf('theme-init.js'))
  })

  it('marks the home page as / and a catch-all page as *', () => {
    expect(pageHtml(SHELL, { title: 'T', description: 'D', url: 'https://www.directrefer.in/', body: '' })).toContain('data-prerender="/"')
    expect(pageHtml(SHELL, { title: 'T', description: 'D', url: 'https://www.directrefer.in/', body: '', match: '*' })).toContain('data-prerender="*"')
  })

  it('sets the robots rule and adds structured data that cannot break out of its script tag', () => {
    const out = pageHtml(SHELL, { title: 'T', description: 'D', url: 'https://www.directrefer.in/a', robots: 'noindex, follow', jsonLd: [{ name: '</script><b>' }] })
    expect(out).toContain('<meta name="robots" content="noindex, follow" />')
    expect(out).toContain('<script type="application/ld+json">{"name":"\\u003c/script>\\u003cb>"}</script>')
  })
})

describe('appShellHtml', () => {
  it('drops the home page address from the shell used by app pages', () => {
    const out = appShellHtml(HTML)
    expect(out).not.toContain('rel="canonical"')
    expect(out).not.toContain('og:url')
    expect(out).toContain('<title>DirectRefer</title>')
  })
})

describe('staticPages', () => {
  const pages = staticPages()

  it('lists every public page with its file path and full title', () => {
    const about = pages.find((p) => p.path === '/about')
    expect(about).toMatchObject({ file: 'about/index.html', title: 'About Us | DirectRefer', url: 'https://www.directrefer.in/about' })
    expect(pages.find((p) => p.path === '/')).toMatchObject({ file: 'index.html', url: 'https://www.directrefer.in/' })
    expect(pages.some((p) => p.path === '/referral/google-india')).toBe(true)
    expect(pages.every((p) => !p.path.startsWith('/job-seeker'))).toBe(true)
  })

  it('gives every page a unique title of at most 60 characters and a unique description of at most 160', () => {
    for (const p of pages) {
      expect(p.title.length, p.path).toBeLessThanOrEqual(60)
      expect(p.description.length, p.path).toBeLessThanOrEqual(160)
      expect(p.title, p.path).toContain('DirectRefer')
      expect(p.title, p.path).not.toContain('Direct Refer')
    }
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length)
    expect(new Set(pages.map((p) => p.description)).size).toBe(pages.length)
  })

  it('adds the right structured data and never an Offer', () => {
    const types = (path: string) => (pages.find((p) => p.path === path)?.jsonLd ?? []).map((j) => (j as { '@type': string })['@type'])
    expect(types('/')).toEqual(['FAQPage'])
    expect(types('/help')).toEqual(['FAQPage'])
    expect(types('/guides/how-to-get-a-referral')).toEqual(['Article'])
    expect(types('/referral/google-india')).toEqual(['WebPage'])
    expect(JSON.stringify(pages)).not.toContain('Offer')
  })

  it('keeps company pages without live data out of search, but lets links be followed', () => {
    expect(pages.find((p) => p.path === '/referral/google-india')?.robots).toBe('noindex, follow')
  })
})
