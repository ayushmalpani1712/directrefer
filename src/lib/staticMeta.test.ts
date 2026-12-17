import { describe, it, expect } from 'vitest'
import { pageHtml, staticPages } from './staticMeta'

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
    const out = pageHtml(HTML, { title: 'About Us | Direct Refer', description: 'Who we are', url: 'https://www.directrefer.in/about' })
    expect(out).toContain('<title>About Us | Direct Refer</title>')
    expect(out).toContain('<meta name="description" content="Who we are" />')
    expect(out).toContain('<meta property="og:title" content="About Us | Direct Refer" />')
    expect(out).toContain('<meta property="og:description" content="Who we are" />')
    expect(out).toContain('<meta property="og:url" content="https://www.directrefer.in/about" />')
    expect(out).toContain('<meta name="twitter:title" content="About Us | Direct Refer" />')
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

describe('staticPages', () => {
  it('lists public pages other than home, with their file path and full title', () => {
    const pages = staticPages()
    const about = pages.find((p) => p.path === '/about')
    expect(about).toEqual({ path: '/about', file: 'about/index.html', title: 'About Us | Direct Refer', description: expect.any(String), url: 'https://www.directrefer.in/about' })
    expect(pages.some((p) => p.path === '/')).toBe(false)
    expect(pages.some((p) => p.path === '/guides/how-to-get-a-referral')).toBe(true)
    expect(pages.every((p) => !p.path.startsWith('/job-seeker'))).toBe(true)
  })
})
