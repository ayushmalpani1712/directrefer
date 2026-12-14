import { test, expect } from '../fixtures/test';

/**
 * Regression tests for BUG-020: screening unreachable — no in-app entry point
 * to either screening route.
 *
 * 1. Student: an application in `screening` status must offer a CTA on the
 *    Applications card that leads to /job-seeker/screening/:jobId (was: the
 *    card only offered Withdraw; the route existed but was reachable only by
 *    typing the URL).
 * 2. Recruiter: the desktop sidebar must link /recruiter/screening (was: zero
 *    links to any recruiter screening route on desktop — only the mobile
 *    bottom nav had one).
 */

const SCREENING_JOB = '48e21b05-b898-4d30-a85e-0d65a27d6927'; // application f8064168, status=screening

function dismissOverlays(page: import('@playwright/test').Page): Promise<void> {
  return (async () => {
    const accept = page.getByRole('button', { name: 'Accept', exact: true });
    await accept.waitFor({ state: 'visible', timeout: 3_000 }).catch(() => {});
    if (await accept.isVisible().catch(() => false)) await accept.click();
    const dismiss = page.locator('button[aria-label="Dismiss onboarding"]');
    if (await dismiss.isVisible().catch(() => false)) await dismiss.click();
    const skip = page.getByRole('button', { name: 'Skip for now' });
    if (await skip.isVisible().catch(() => false)) await skip.click();
  })();
}

test.describe('Screening entry points (BUG-020)', () => {
  test('student Applications card links into the screening flow', async ({ studentPage }) => {
    await studentPage.goto('/job-seeker/applications');
    await dismissOverlays(studentPage);

    const cta = studentPage.locator(`a[href="/job-seeker/screening/${SCREENING_JOB}"]`);
    await expect(cta.first()).toBeVisible({ timeout: 20_000 });
    await expect(cta.first()).toContainText(/take screening/i);

    await cta.first().click();
    await studentPage.waitForURL(`**/job-seeker/screening/${SCREENING_JOB}`, { timeout: 15_000 });

    // The screening page renders one of its real states: the form, the
    // cooldown gate, or the already-screened gate — not a bounce/blank page.
    await expect(
      studentPage.getByText(/Already Screened|Cooldown Period|Screening:/).first(),
    ).toBeVisible({ timeout: 20_000 });
  });

  test('recruiter desktop sidebar links to the screening queue', async ({ recruiterPage }) => {
    await recruiterPage.goto('/recruiter/dashboard');
    await dismissOverlays(recruiterPage);

    const link = recruiterPage.locator('a[href="/recruiter/screening"]');
    await expect(link.first()).toBeVisible({ timeout: 20_000 });
    await expect(link.first()).toHaveText(/screening/i);

    await link.first().click();
    await recruiterPage.waitForURL('**/recruiter/screening', { timeout: 15_000 });

    // Queue page chrome renders (empty under current RLS, but reachable)
    await expect(recruiterPage.getByText('Screening Review')).toBeVisible({ timeout: 20_000 });
  });
});
