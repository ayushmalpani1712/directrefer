import { test, expect, chromium, type BrowserContext } from '@playwright/test'
import { cpSync, mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const CHROME = process.env.PW_CHROMIUM || 'C:\\Users\\ayush\\AppData\\Local\\ms-playwright\\chromium-1234\\chrome-win64\\chrome.exe'
const SOURCE = resolve('chrome-extension')
const STUB = 'https://stub.supabase.test'
const PAYLOAD = '<img src=x onerror="window.__pwned=1">Acme'

let dir = ''
let ctx: BrowserContext
let queries: string[] = []

function jobPage(company: string) {
  const escaped = company.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  return `<!doctype html><html><head><title>Engineer</title></head><body>
    <div class="job-details-jobs-unified-top-card__company-name"><a>${escaped}</a></div>
  </body></html>`
}

test.beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'dr-ext-'))
  const ext = join(dir, 'ext')
  cpSync(SOURCE, ext, { recursive: true })
  writeFileSync(join(ext, 'config.js'), `const CONFIG = { SUPABASE_URL: '${STUB}', SUPABASE_ANON_KEY: 'test-anon' };\n`)
  ctx = await chromium.launchPersistentContext(join(dir, 'profile'), {
    executablePath: CHROME,
    headless: true,
    args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  })
  await ctx.route(`${STUB}/**`, async (route) => {
    queries.push(decodeURIComponent(route.request().url()))
    const company = /ilike\.\*([^*&]+)\*/.exec(decodeURIComponent(route.request().url()))?.[1] ?? ''
    const rows = company.toLowerCase().includes('google') ? [{ user_id: 'u1' }, { user_id: 'u2' }] : []
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(rows) })
  })
  await ctx.route('https://www.linkedin.com/jobs/**', async (route) => {
    const u = new URL(route.request().url())
    await route.fulfill({ status: 200, contentType: 'text/html', body: jobPage(u.searchParams.get('company') ?? '') })
  })
})

test.afterAll(async () => {
  await ctx?.close()
  rmSync(dir, { recursive: true, force: true })
})

test.beforeEach(() => { queries = [] })

test('manifest loads the config, declares icons that exist, and asks for no host access', () => {
  const manifest = JSON.parse(readFileSync(join(SOURCE, 'manifest.json'), 'utf8'))
  expect(manifest.content_scripts[0].js).toEqual(['config.js', 'content.js'])
  for (const size of ['16', '32', '48', '128']) {
    expect(manifest.icons[size], size).toBeTruthy()
    expect(existsSync(join(SOURCE, manifest.icons[size])), manifest.icons[size]).toBe(true)
  }
  expect(manifest.host_permissions ?? []).toEqual([])
})

test('shows how many professionals are open to referrals at the company on the job page', async () => {
  const page = await ctx.newPage()
  await page.goto('https://www.linkedin.com/jobs/view/1?company=Google')
  const sidebar = page.locator('#directrefer-sidebar')
  await expect(sidebar).toBeVisible({ timeout: 15_000 })
  await expect(sidebar).toContainText('Google India')
  await expect(sidebar).toContainText('2 professionals open to referrals')
  await expect(sidebar).not.toContainText('verified')
  await expect(sidebar.getByRole('link', { name: /request a referral/i })).toHaveAttribute('href', 'https://www.directrefer.in/referral/google-india')
  expect(queries.some((q) => q.includes('show_on_find=eq.true') && q.includes('open_for_referrals=eq.true'))).toBe(true)
  await page.close()
})

test('treats a scraped company name as text, never as HTML', async () => {
  const page = await ctx.newPage()
  await page.goto(`https://www.linkedin.com/jobs/view/2?company=${encodeURIComponent(PAYLOAD)}`)
  const sidebar = page.locator('#directrefer-sidebar')
  await expect(sidebar).toBeVisible({ timeout: 15_000 })
  await expect(sidebar.locator('img')).toHaveCount(0)
  await expect(sidebar).toContainText('<img src=x')
  expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined()
  await expect(sidebar.getByRole('link', { name: /join directrefer/i })).toHaveAttribute('href', 'https://www.directrefer.in/login')
  await page.close()
})
