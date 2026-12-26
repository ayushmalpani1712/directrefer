import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (file) => readFileSync(path.join(root, file), 'utf8')
const failures = []
const passes = []
const check = (ok, label) => (ok ? passes : failures).push(label)

const robots = read('public/robots.txt')
const disallowed = robots.split(/\r?\n/).filter((l) => /^disallow:/i.test(l)).map((l) => l.slice(l.indexOf(':') + 1).trim())
for (const blocked of ['/login', '/signup', '/app/', '/job-seeker/', '/professional/', '/recruiter/']) {
  const hit = disallowed.some((d) => d !== '' && (blocked === d || blocked.startsWith(d) || d.startsWith(blocked)))
  check(!hit, `robots.txt does not disallow ${blocked}`)
}
for (const needed of ['/admin', '/api/']) check(disallowed.includes(needed), `robots.txt disallows ${needed}`)

const vercel = JSON.parse(read('vercel.json'))
const headerRules = vercel.headers ?? []
const NON_HTML = /^\/(assets|api|ocr)\//
const openCors = headerRules.filter((r) => !NON_HTML.test(r.source) && r.headers.some((h) => h.key.toLowerCase() === 'access-control-allow-origin' && h.value.trim() === '*'))
check(openCors.length === 0, 'vercel.json has no "Access-Control-Allow-Origin: *" on HTML routes')

const csps = headerRules.flatMap((r) => r.headers).filter((h) => h.key.toLowerCase() === 'content-security-policy').map((h) => h.value)
check(csps.length > 0, 'vercel.json sends a Content-Security-Policy')
const scriptSrc = csps.map((v) => v.split(';').map((d) => d.trim()).find((d) => d.startsWith('script-src ')) ?? '')
check(scriptSrc.every((d) => d !== '' && !d.includes("'unsafe-inline'")), "script-src has no 'unsafe-inline'")

const noindex = headerRules.find((r) => r.headers.some((h) => h.key.toLowerCase() === 'x-robots-tag' && /noindex/.test(h.value)))
const privateRe = noindex ? new RegExp(`^${noindex.source}$`) : null
for (const p of ['/login', '/app/dashboard', '/job-seeker/dashboard', '/professional/dashboard', '/recruiter/dashboard', '/admin/overview']) {
  check(Boolean(privateRe?.test(p)), `vercel.json sends X-Robots-Tag noindex on ${p}`)
}
for (const p of ['/', '/about', '/referral-jobs']) check(!privateRe?.test(p), `vercel.json does not noindex ${p}`)

if (!existsSync(path.join(root, 'dist/index.html'))) {
  failures.push('dist/index.html exists (run npm run build first)')
} else {
  const html = read('dist/index.html')
  check(/<html[^>]*\blang="en-IN"/.test(html), 'dist/index.html has lang="en-IN"')
  check(!/https?:\/\/directrefer\.in/.test(html), 'dist/index.html has no https://directrefer.in without www')
}

if (existsSync(path.join(root, 'dist/app-private.html'))) {
  check(/<meta name="robots" content="noindex, nofollow"/.test(read('dist/app-private.html')), 'dist/app-private.html says noindex, nofollow, matching the X-Robots-Tag header')
  const rewrites = vercel.rewrites ?? []
  const wrong = rewrites.filter((r) => r.destination === '/app.html' && privateRe?.test(r.source.replace(/\(([^)|]*)[^)]*\)/g, '$1').replace('[^/]+', 'x')))
  check(wrong.length === 0, 'no noindex route is served the indexable shell')
} else {
  failures.push('dist/app-private.html exists (run npm run build first)')
}

for (const label of passes) console.log(`PASS  ${label}`)
for (const label of failures) console.log(`FAIL  ${label}`)
console.log(`\n${passes.length} passed, ${failures.length} failed`)
process.exit(failures.length ? 1 : 0)
