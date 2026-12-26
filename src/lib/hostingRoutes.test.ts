import { describe, expect, it } from 'vitest'
import { staticPages } from './staticMeta'
import { routeMeta } from './seo'
import { COMPANIES, LOCATIONS, ROLES } from '../data/referral-seo'
import rawConfig from '../../vercel.json?raw'
import app from '../App.tsx?raw'
import robots from '../../public/robots.txt?raw'

interface Rule { source: string; destination: string; statusCode?: number; permanent?: boolean; has?: unknown }
interface Header { source: string; headers: { key: string; value: string }[] }

const config = JSON.parse(rawConfig) as { redirects: Rule[]; rewrites: Rule[]; headers: Header[] }

const prerendered = new Set(staticPages().map((p) => p.path))
const rules = [...config.redirects.filter((r) => !r.has), ...config.rewrites].map((r) => ({ ...r, re: new RegExp(`^${r.source.replace(/:path\*/g, '.*')}$`) }))
const target = (path: string) => (prerendered.has(path) ? 'file' : rules.find((r) => r.re.test(path))?.destination)
const sample = (path: string) => path.replace(/:\w+/g, 'abc-123')

function appRoutes(): string[] {
  const out: string[] = []
  const admin = app.slice(app.indexOf('<Route path="/admin"'))
  const block = admin.slice(0, admin.indexOf('\n                  </Route>'))
  for (const m of app.matchAll(/<Route path="(\/[^"]*)"/g)) if (!m[1].endsWith('/*')) out.push(m[1])
  for (const m of block.matchAll(/<Route path="([a-z][^"]*)"/g)) out.push(`/admin/${m[1]}`)
  return out
}

describe('hosting routes', () => {
  const routes = appRoutes()

  it('finds the routes in App.tsx', () => {
    expect(routes.length).toBeGreaterThan(90)
    expect(routes).toContain('/admin/audit-log')
    expect(routes).toContain('/app/request-referral/:id')
    expect(routes).toContain('/app/requests')
  })

  it('serves every page the app knows, so a refresh or a shared link never hits the 404 page', () => {
    const missing = routes
      .filter((r) => !r.startsWith('/referral/') && !r.startsWith('/guides/'))
      .filter((r) => !target(sample(r)))
    expect(missing).toEqual([])
  })

  it('serves every company, role and location address', () => {
    for (const c of COMPANIES) {
      expect(target(`/referral/${c.slug}`), c.slug).toBe('file')
      expect(target(`/referral/${c.slug}/${ROLES[0].slug}`), c.slug).toBe('/app.html')
    }
    for (const r of ROLES) expect(target(`/referral/${COMPANIES[0].slug}/${r.slug}`), r.slug).toBe('/app.html')
    for (const l of LOCATIONS) expect(target(`/referral/${COMPANIES[0].slug}/${ROLES[0].slug}/${l.slug}`), l.slug).toBe('/app.html')
  })

  it('leaves addresses that match no route to the 404 page', () => {
    for (const path of ['/zz-not-a-page', '/admin/zz', '/app/zz', '/job-seeker/zz', '/referral/zz-not-a-company', '/referral/google-india/zz', '/guides/zz', '/login/zz', '/wp-admin', '/.env']) {
      expect(target(path), path).toBeUndefined()
    }
  })

  it('uses only flat patterns, because the host rejects a group inside a group', () => {
    const nested = [...config.redirects, ...config.rewrites].map((r) => r.source).filter((source) => /\([^)]*\(/.test(source))
    expect(nested).toEqual([])
  })

  it('redirects a trailing slash instead of answering 404', () => {
    expect((config as { trailingSlash?: boolean }).trailingSlash).toBe(false)
  })

  it('answers the access-denied and error pages with their real status codes', () => {
    expect(target('/forbidden')).toBe('/api/status?code=403')
    expect(target('/server-error')).toBe('/api/status?code=500')
  })

  it('sends the bare domain to www with a single 301', () => {
    const host = config.redirects.find((r) => r.has)
    expect(host).toMatchObject({ source: '/(.*)', destination: 'https://www.directrefer.in/$1', statusCode: 301 })
    expect(host?.permanent).toBeUndefined()
  })

  it('keeps the security headers on every response', () => {
    const all = Object.fromEntries((config.headers.find((h) => h.source === '/(.*)')?.headers ?? []).map((h) => [h.key, h.value]))
    expect(all['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains; preload')
    expect(all['X-Content-Type-Options']).toBe('nosniff')
    expect(all['X-Frame-Options']).toBe('DENY')
    expect(all['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
    expect(all['Permissions-Policy']).toBe('camera=(), microphone=(), geolocation=()')
    expect(all['Content-Security-Policy']).toContain("frame-ancestors 'none'")
    expect(all['Content-Security-Policy']).toContain("script-src 'self' 'wasm-unsafe-eval' https://accounts.google.com;")
    expect(all['Content-Security-Policy']).not.toContain("'unsafe-eval'")
  })

  it('blocks only the admin area and the API in robots.txt', () => {
    const disallowed = robots.split(/\r?\n/).filter((l: string) => l.startsWith('Disallow:')).map((l: string) => l.slice(9).trim())
    expect(disallowed).toEqual(['/admin', '/api/'])
  })

  it('serves private pages and people profiles a shell whose own robots tag says noindex, matching the header', () => {
    const rule = config.headers.find((h) => h.headers.some((x) => x.key === 'X-Robots-Tag'))
    const re = new RegExp(`^${rule?.source}$`)
    for (const p of ['/login', '/forgot-password', '/dashboard', '/auth/callback', '/app/dashboard', '/app/requests', '/job-seeker/dashboard', '/professional/profile', '/recruiter/jobs', '/admin/users', '/settings', '/professionals/abc-123', '/job-seekers/abc-123']) {
      expect(re.test(p), p).toBe(true)
      expect(target(p), p).toBe('/app-private.html')
    }
    for (const p of ['/jobs/abc-123', '/company/abc-123']) {
      expect(re.test(p), p).toBe(false)
      expect(target(p), p).toBe('/app.html')
    }
    for (const r of config.rewrites.filter((x) => x.destination === '/app-private.html' || x.destination === '/app.html')) {
      const first = sample(r.source.replace(/\((?:\[\^\/\]\+|[^)]*)\)/g, (m) => (m.startsWith('([^') ? 'abc-123' : m.slice(1, -1).split('|')[0])))
      expect(re.test(first) ? '/app-private.html' : '/app.html', r.source.slice(0, 60)).toBe(r.destination)
    }
  })

  it('gives every app route the same answer in the noindex header and in the tag the app sets after load', () => {
    const rule = config.headers.find((h) => h.headers.some((x) => x.key === 'X-Robots-Tag'))
    const re = new RegExp(`^${rule?.source}$`)
    const disagree = routes.map(sample).filter((p) => re.test(p) && !routeMeta(p).noindex)
    expect(disagree).toEqual([])
  })

  it('marks private and sign-in pages noindex in a header that crawlers can read', () => {
    const rule = config.headers.find((h) => h.headers.some((x) => x.key === 'X-Robots-Tag'))
    const re = new RegExp(`^${rule?.source}$`)
    for (const p of ['/login', '/reset-password', '/dashboard', '/settings', '/auth/callback', '/app/dashboard', '/app/requests', '/job-seeker/dashboard', '/job-seeker', '/professional/referrals', '/recruiter/jobs', '/admin/users', '/professionals/abc', '/job-seekers/abc']) expect(re.test(p), p).toBe(true)
    for (const p of ['/', '/about', '/referral-jobs', '/referral', '/guides', '/jobs/abc', '/company/abc', '/for/freshers']) expect(re.test(p), p).toBe(false)
    expect(rule?.headers.find((x) => x.key === 'X-Robots-Tag')?.value).toBe('noindex, nofollow')
  })

  it('does not send an open cross-origin header on pages', () => {
    const open = config.headers.filter((h) => h.headers.some((x) => x.key === 'Access-Control-Allow-Origin' && x.value === '*'))
    expect(open).toEqual([])
  })
})
