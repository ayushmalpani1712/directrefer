import { test, expect } from '@playwright/test';
import { signInViaAPI, TEST_USERS } from '../fixtures/auth';

/**
 * Viewing-as bar removal: no blue strip anywhere, header flush at top,
 * avatar menu exposes no view-as controls to normal users.
 */

const WIDTHS = [360, 390, 430, 1280];
const PATHS = ['/job-seeker/dashboard', '/job-seeker/professionals', '/job-seeker/applications'];

for (const w of WIDTHS) {
  test.describe(`@${w}px`, () => {
    test('no view-as bar, header at top, no overflow, no switch-back control for normal users', async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
      const page = await ctx.newPage();
      await signInViaAPI(page, TEST_USERS.student);

      for (const path of PATHS) {
        await page.goto(path, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(2000);

        // 1. no blue viewing-as bar / no switch-back text anywhere
        expect(await page.locator('text=Switch back to Admin').count(), `switch-back on ${path}`).toBe(0);
        expect(await page.locator('text=Viewing as').count(), `viewing-as line on ${path}`).toBe(0);

        // 2. header sits at the top with no gap (sticky top-0)
        const headerTop = await page.evaluate(() => {
          const h = document.querySelector('header');
          return h ? Math.round(h.getBoundingClientRect().top) : -1;
        });
        expect(headerTop, `header top on ${path}`).toBeLessThanOrEqual(1);

        // 3. no horizontal overflow
        const dims = await page.evaluate(() => ({
          sw: document.documentElement.scrollWidth,
          iw: window.innerWidth,
        }));
        expect(dims.sw, `overflow on ${path}`).toBeLessThanOrEqual(dims.iw);
      }

      // 4. avatar menu: no view-as controls for a normal user
      await page.goto('/job-seeker/dashboard', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1500);
      await page.locator('button[aria-label="Account menu"]').first().click();
      await page.waitForTimeout(500);
      expect(await page.locator('text=Switch back to Admin').count(), 'menu switch-back').toBe(0);
      expect(await page.locator('text=View as').count(), 'menu view-as items').toBe(0);
      expect(await page.locator('text=Viewing as:').count(), 'menu viewing-as line').toBe(0);
      // menu itself is usable (sanity: it opened)
      expect(await page.locator('text=Account Settings').count()).toBeGreaterThan(0);

      await ctx.close();
    });
  });
}
