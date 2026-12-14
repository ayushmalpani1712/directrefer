import { test, expect } from '@playwright/test'

const VIEWPORTS = [
  { name: 'phone', width: 375, height: 812 },
  { name: 'android', width: 360, height: 800 },
  { name: 'iphone', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
]

for (const vp of VIEWPORTS) {
  test(`login page is unchanged on ${vp.name}`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('dr_cookie_consent', 'accepted'))
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await page.goto('/login')
    await page.getByRole('heading', { name: /welcome back/i }).waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(1500)
    await expect(page).toHaveScreenshot(`login-${vp.name}.png`, { fullPage: true })
  })
}
