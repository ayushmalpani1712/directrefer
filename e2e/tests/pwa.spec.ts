import { test, expect, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'fs'
import path from 'path'

const DIST_SW = path.resolve(process.cwd(), 'dist/sw.js')

async function controlled(page: Page) {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
}

test.describe('PWA', () => {
  test.skip(!process.env.PWA_PREVIEW, 'Runs against `vite preview` of a production build: set PWA_PREVIEW=1 and BASE_URL')

  test('service worker registers and takes control', async ({ page }) => {
    await controlled(page)
    const caches = await page.evaluate(() => window.caches.keys())
    expect(caches.some((k) => k.startsWith('dr-shell-'))).toBe(true)
  })

  test('reloading while offline shows the offline page', async ({ page, context }) => {
    await controlled(page)
    await context.setOffline(true)
    await page.goto('/about').catch(() => {})
    await expect(page.getByRole('heading', { name: 'You’re offline' })).toBeVisible()
    await context.setOffline(false)
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page).toHaveURL(/\/about$/)
  })

  test('a new build shows the update prompt, and Refresh activates it', async ({ page }) => {
    await controlled(page)
    const original = readFileSync(DIST_SW, 'utf8')
    try {
      writeFileSync(DIST_SW, original.replace(/dr-build-[\w-]+/, 'dr-build-e2e-next'))
      await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update())
      await expect(page.getByText('A new version is ready')).toBeVisible({ timeout: 15_000 })
      await Promise.all([
        page.waitForEvent('framenavigated', { timeout: 15_000 }),
        page.getByRole('button', { name: 'Refresh' }).click(),
      ])
      await page.waitForLoadState('load')
      await expect.poll(() => page.evaluate(() => window.caches.keys()).catch(() => []), { timeout: 15_000 }).toContain('dr-shell-dr-build-e2e-next')
    } finally {
      writeFileSync(DIST_SW, original)
    }
  })

  test('a push message always shows a notification, even while the app is open (Safari revokes silent pushes)', async ({ page, context }) => {
    await context.grantPermissions(['notifications'])
    await controlled(page)
    const cdp = await context.newCDPSession(page)
    const registrationId = await new Promise<string>((resolve) => {
      cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
        const r = registrations.find((x: { scopeURL: string; isDeleted: boolean }) => !x.isDeleted && x.scopeURL.startsWith('http'))
        if (r) resolve(r.registrationId)
      })
      void cdp.send('ServiceWorker.enable')
    })
    const origin = new URL(page.url()).origin
    const payload = (extra: Record<string, unknown>) => JSON.stringify({ title: 'Referral accepted', body: 'Ravi accepted your request.', url: '/notifications', tag: 'n1', ...extra })
    const shown = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => ({ title: n.title, body: n.body, url: (n.data as { url?: string })?.url })))

    expect(await page.evaluate(() => document.visibilityState)).toBe('visible')
    await cdp.send('ServiceWorker.deliverPushMessage', { origin, registrationId, data: payload({}) })
    await expect.poll(shown, { timeout: 10_000 }).toEqual([{ title: 'Referral accepted', body: 'Ravi accepted your request.', url: '/notifications' }])
  })

  test('a missing image is never cached as the app page', async ({ page }) => {
    await controlled(page)
    const cached = await page.evaluate(async () => {
      await fetch('/definitely-missing-image.png').catch(() => undefined)
      await new Promise((r) => setTimeout(r, 1000))
      const hit = await caches.match('/definitely-missing-image.png')
      return hit ? hit.headers.get('content-type') : null
    })
    expect(cached).toBeNull()
  })
})
