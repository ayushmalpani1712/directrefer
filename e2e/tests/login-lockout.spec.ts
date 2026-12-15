import { test, expect } from '../fixtures/test';
import { TEST_USERS } from '../fixtures/auth';

/**
 * Regression test for BUG-002: brute-force protection on the login form.
 *
 * Expected behavior (per source design in Login.tsx):
 *  - attempt 1..4 → inline error includes "N attempts remaining" countdown
 *  - attempt 5     → "Too many failed attempts. Account locked for 15 minutes."
 *  - while locked  → even the CORRECT password is rejected client-side (no navigation)
 *  - the per-email counter persists in localStorage
 */
test.describe('Login brute-force protection (BUG-002)', () => {
  test.fixme(true, 'Lockout is off on the live login page; turning it on is an owner decision under the login freeze')
  test('failed attempts show a countdown, then a 15-min lockout that blocks the correct password', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');

    const accept = page.getByRole('button', { name: 'Accept', exact: true });
    if (await accept.isVisible().catch(() => false)) await accept.click();

    const email = TEST_USERS.student.email;
    const wrong = 'Definitely-Wrong-Passw0rd!';

    // Attempt 1 → countdown appears
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', wrong);
    await page.click('button[type="submit"]');
    await expect(page.getByText(/4 attempts remaining/)).toBeVisible({ timeout: 15_000 });

    // Attempts 2..4 → countdown decrements
    for (let i = 2; i <= 4; i++) {
      await page.fill('input[type="password"]', wrong);
      await page.click('button[type="submit"]');
      await expect(page.getByText(new RegExp(`${5 - i} attempts remaining`))).toBeVisible({ timeout: 15_000 });
    }

    // Attempt 5 → hard lockout message
    await page.fill('input[type="password"]', wrong);
    await page.click('button[type="submit"]');
    await expect(page.getByText('Too many failed attempts. Account locked for 15 minutes.')).toBeVisible({ timeout: 15_000 });

    // While locked → the submit button is disabled by design (Login.tsx:484),
    // so even the CORRECT password cannot be submitted; stays on /login.
    await page.fill('input[type="password"]', TEST_USERS.student.password);
    const submit = page.locator('button[type="submit"]');
    await expect(submit).toBeDisabled();
    await expect(page.getByText(/Account locked due to too many attempts/)).toBeVisible({ timeout: 15_000 });

    // Enter-key implicit submission must also be blocked while locked
    await page.press('input[type="password"]', 'Enter');
    await page.waitForTimeout(500);
    expect(new URL(page.url()).pathname).toBe('/login');
    await expect(submit).toBeDisabled();

    // Per-email counter persisted
    const raw = await page.evaluate(
      (key) => localStorage.getItem(`dr_login_attempts:${key}`),
      email.toLowerCase(),
    );
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw as string).count).toBeGreaterThanOrEqual(5);
  });
});
