import { test, expect, type Page } from '@playwright/test';
import { signInViaAPI, TEST_USERS } from '../fixtures/auth';

/**
 * Free-tier spot checks:
 *  1. Flags off -> zero third-party network calls while browsing.
 *  2. IsThisYouCard: shows when pending, saves nothing before Confirm,
 *     dismisses on Confirm.
 */

const ALLOWED_HOSTS = [
  'localhost',
  '127.0.0.1',
  'ecdqnysmosxmojhvxbdu.supabase.co',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'accounts.google.com',
  'www.google.com',
  'google.com',
];

function isAllowed(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return ALLOWED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

function collectThirdParty(page: Page): string[] {
  const offenders: string[] = [];
  page.on('request', (req) => {
    const type = req.resourceType();
    if (type !== 'xhr' && type !== 'fetch') return;
    if (!isAllowed(req.url())) offenders.push(req.url());
  });
  return offenders;
}

function collectWrites(page: Page): string[] {
  const writes: string[] = [];
  page.on('request', (req) => {
    const type = req.resourceType();
    if (type !== 'xhr' && type !== 'fetch') return;
    const method = req.method();
    if (method === 'GET' || method === 'HEAD') return;
    if (req.url().includes('/rest/v1/')) writes.push(`${method} ${req.url()}`);
  });
  return writes;
}

test('flags off: browsing makes zero third-party calls', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await signInViaAPI(page, TEST_USERS.professional);

  const offenders = collectThirdParty(page);

  await page.goto('/professional/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  await page.goto('/professional/professionals', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);

  expect(offenders, `third-party calls: ${offenders.join(' | ')}`).toEqual([]);
  await ctx.close();
});

test('IsThisYouCard: visible when pending, no writes before Confirm', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await signInViaAPI(page, TEST_USERS.professional);

  await page.evaluate(() => {
    localStorage.setItem('dr_confirm_pending', '1');
    localStorage.removeItem('dr_confirm_done');
  });

  const writes = collectWrites(page);
  await page.goto('/professional/profile', { waitUntil: 'domcontentloaded' });

  const card = page.getByTestId('is-this-you-card');
  await expect(card).toBeVisible({ timeout: 15000 });
  await expect(card).toContainText('Is this you?');

  const writesBeforeConfirm = writes.length;
  await page.waitForTimeout(3000);
  expect(
    writes,
    `unexpected writes before Confirm: ${writes.join(' | ')}`,
  ).toHaveLength(writesBeforeConfirm);

  await card.getByRole('button', { name: 'Confirm' }).click();
  await expect(card).toBeHidden({ timeout: 10000 });

  const pending = await page.evaluate(() => localStorage.getItem('dr_confirm_pending'));
  expect(pending).toBeNull();

  await ctx.close();
});
