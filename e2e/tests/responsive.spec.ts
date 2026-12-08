import { test, expect, type Page } from '@playwright/test';
import { signInViaAPI, TEST_USERS } from '../fixtures/auth';

/**
 * Phase 11 responsive verification: overflow, navigation, active state and
 * container width at 360 / 390 / 430 / 768 / 1024 / 1280 / 1920 px.
 */

const WIDTHS = [360, 390, 430, 768, 1024, 1280, 1920];
const HEIGHT = 900;

type PageFacts = {
  scrollWidth: number;
  innerWidth: number;
  mainPaddingBottom: number;
  mainWidth: number;
  mainRight: number;
  overflowingEls: string[];
  bottomNavVisible: boolean;
  sidebarVisible: boolean;
  bottomNavActive: string | null;
  sidebarActive: string | null;
  headerBottom: number;
  navTop: number;
  navBottom: number;
  clippedButtons: string[];
};

async function inspect(page: Page, path: string): Promise<PageFacts> {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);

  return page.evaluate(() => {
    const isVisible = (el: Element | null): boolean => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
    };

    const bottomNav = document.querySelector('nav[aria-label="Main navigation"][class*="md:hidden"]');
    const sidebar = document.querySelector('[data-slot="sidebar-container"]');
    const main = document.querySelector('#main-content');
    const header = document.querySelector('header');

    const overflowingEls: string[] = [];
    const clippedButtons: string[] = [];
    for (const el of Array.from(document.querySelectorAll('main *, header *, nav *'))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > window.innerWidth + 1 || r.left < -1) {
        const anc: string[] = [];
        let p: Element | null = el.parentElement;
        for (let i = 0; i < 5 && p; i++) {
          const pr = p.getBoundingClientRect();
          anc.push(`${p.tagName.toLowerCase()}[${Math.round(pr.left)}-${Math.round(pr.right)}]`);
          p = p.parentElement;
        }
        overflowingEls.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} right=${Math.round(r.right)} left=${Math.round(r.left)} w=${Math.round(r.width)} ancestors=${anc.join(' > ')} text="${(el.textContent || '').trim().slice(0, 40)}"`);
      }
      if ((el.tagName === 'BUTTON' || el.tagName === 'A') && el.scrollWidth > el.clientWidth + 2) {
        clippedButtons.push(`${el.tagName.toLowerCase()}:${(el.textContent || '').trim().slice(0, 30)}`);
      }
    }

    const mainStyle = main ? getComputedStyle(main) : null;
    const navRect = bottomNav?.getBoundingClientRect();
    const headerRect = header?.getBoundingClientRect();

    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      mainPaddingBottom: mainStyle ? parseFloat(mainStyle.paddingBottom) : 0,
      mainWidth: main ? Math.round(main.getBoundingClientRect().width) : 0,
      mainRight: main ? Math.round(main.getBoundingClientRect().right) : 0,
      overflowingEls: overflowingEls.slice(0, 5),
      bottomNavVisible: isVisible(bottomNav),
      sidebarVisible: isVisible(sidebar),
      bottomNavActive:
        (bottomNav?.querySelector('[aria-current="page"]')?.textContent || '').trim() || null,
      sidebarActive:
        (sidebar?.querySelector('[data-active="true"]')?.textContent || '').trim() || null,
      headerBottom: headerRect ? Math.round(headerRect.bottom) : 0,
      navTop: navRect ? Math.round(navRect.top) : 0,
      navBottom: navRect ? Math.round(navRect.bottom) : 0,
      clippedButtons: clippedButtons.slice(0, 5),
    };
  });
}

for (const w of WIDTHS) {
  test.describe(`@${w}px`, () => {
    test(`landing has no horizontal overflow`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT } });
      const page = await ctx.newPage();
      const facts = await inspect(page, '/');
      expect(facts.scrollWidth, `scrollWidth ${facts.scrollWidth} > innerWidth ${facts.innerWidth}`).toBeLessThanOrEqual(facts.innerWidth);
      await ctx.close();
    });

    test(`student app: nav, active state, container`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT } });
      const page = await ctx.newPage();
      await signInViaAPI(page, TEST_USERS.student);
      const facts = await inspect(page, '/job-seeker/dashboard');

      // 1. no horizontal overflow
      expect(facts.scrollWidth, `overflow: ${facts.overflowingEls.join(' | ')}`).toBeLessThanOrEqual(facts.innerWidth);

      // 2. no element sticking out of the viewport
      expect(facts.overflowingEls, 'elements beyond viewport').toEqual([]);

      // 3. no clipped buttons/links
      expect(facts.clippedButtons, 'clipped interactive elements').toEqual([]);

      // 4. correct navigation per width
      if (w < 768) {
        expect(facts.bottomNavVisible, 'bottom nav must show on mobile').toBe(true);
        expect(facts.sidebarVisible, 'sidebar must hide on mobile').toBe(false);
        // content bottom padding so bottom nav never covers it
        expect(facts.mainPaddingBottom, 'main bottom padding').toBeGreaterThanOrEqual(64);
        // fixed header and bottom nav must not overlap
        expect(facts.navTop, 'bottom nav overlaps header').toBeGreaterThan(facts.headerBottom);
        // active bottom-nav item matches the route
        expect(facts.bottomNavActive, 'active bottom nav item').toMatch(/dashboard/i);
      } else {
        expect(facts.bottomNavVisible, 'bottom nav must hide on desktop').toBe(false);
        expect(facts.sidebarVisible, 'sidebar must show on desktop').toBe(true);
        expect(facts.sidebarActive, 'active sidebar item').toBeTruthy();
      }

      // 5. content not edge-to-edge on wide screens (max-w-6xl = 1152px)
      if (w >= 1280) {
        expect(facts.mainWidth, 'main container width').toBeLessThanOrEqual(1152);
        expect(facts.mainWidth, 'main must not stretch edge to edge').toBeLessThan(w - 100);
      }

      await ctx.close();
    });

    test(`browse jobs: no overflow`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT } });
      const page = await ctx.newPage();
      await signInViaAPI(page, TEST_USERS.student);
      const facts = await inspect(page, '/job-seeker/browse-jobs');
      expect(facts.scrollWidth, `overflow: ${facts.overflowingEls.join(' | ')}`).toBeLessThanOrEqual(facts.innerWidth);
      expect(facts.overflowingEls).toEqual([]);
      await ctx.close();
    });
  });
}
