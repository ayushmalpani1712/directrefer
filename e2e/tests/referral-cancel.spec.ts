import { test, expect } from '../fixtures/test';
import { TEST_USERS } from '../fixtures/auth';
import { createClient } from '@supabase/supabase-js';

/**
 * Regression test for BUG-010: "Cancel" on a referral request silently no-ops.
 *
 * Two layered defects:
 *  1. DB: referrals RLS has an UPDATE policy for the professional/admin only —
 *     the requester's UPDATE is filtered to 0 rows (PostgREST reports 200 []).
 *  2. Client: db.ts cancelReferral treats "no error" as success (a 0-row update
 *     is not an error), AppContext only rolls back on promise rejection, and
 *     MyReferrals shows an unconditional success toast.
 *
 * Expected: cancel persists (status -> expired), the row lands on the Declined
 * tab after reload, and the success toast only appears once it actually saved.
 */

const JOB_TITLE = `BUG-010 Cancel Probe ${Date.now()}`;

const admin = createClient(
  process.env.VITE_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY as string,
);

async function userId(email: string): Promise<string> {
  const { data } = await admin.auth.admin.listUsers();
  const u = data?.users.find((x) => x.email === email);
  if (!u) throw new Error(`test user not found: ${email}`);
  return u.id;
}

async function readStatus(id: string): Promise<string | null> {
  const { data, error } = await admin
    .from('referrals')
    .select('status, pipeline_stage, progress')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data?.status ?? null;
}

test.describe('Referral cancel persists (BUG-010)', () => {
  test('requester cancel moves the row to expired and it stays there after reload', async ({ studentPage: page }) => {
    const requester = await userId(TEST_USERS.student.email);
    const professional = await userId(TEST_USERS.professional.email);

    // Seed a pending referral owned by the student (isolates the cancel path
    // from the wizard bugs BUG-011/012, which are out of scope here).
    const { data: seeded, error: seedError } = await admin
      .from('referrals')
      .insert({
        requester_id: requester,
        professional_id: professional,
        job_title: JOB_TITLE,
        status: 'pending',
        pipeline_stage: 'requested',
        progress: 15,
        policy_acknowledged: true,
        note: 'BUG-010 regression seed',
      })
      .select('id')
      .single();
    if (seedError) throw new Error(`seed failed: ${seedError.message}`);
    const seedId = seeded.id as string;

    try {
      await page.goto('/job-seeker/referrals');
      await page.waitForLoadState('domcontentloaded');

      const accept = page.getByRole('button', { name: 'Accept', exact: true });
      await accept.waitFor({ state: 'visible', timeout: 8_000 }).catch(() => {});
      if (await accept.isVisible().catch(() => false)) await accept.click();

      await page.getByRole('heading', { level: 1 }).first().waitFor({ timeout: 25_000 });

      // The seeded row is the student's only non-accepted referral → its Cancel
      // button is unique on the page.
      await expect(page.getByText(JOB_TITLE, { exact: true })).toBeVisible({ timeout: 15_000 });
      const cancel = page.getByRole('button', { name: 'Cancel', exact: true });
      await expect(cancel).toBeVisible();
      await cancel.click();

      // Dismiss NPS prompt if it appears after the action
      const skip = page.getByRole('button', { name: 'Skip for now' });
      await skip.waitFor({ state: 'visible', timeout: 4_000 }).catch(() => {});
      if (await skip.isVisible().catch(() => false)) await skip.click();

      // ── THE CRUX: the cancel must actually persist ─────────────────────
      await expect
        .poll(async () => readStatus(seedId), { timeout: 12_000, intervals: [500] })
        .toBe('expired');

      // Success toast is truthful (shown because it saved, not before)
      await expect(page.getByText('Request cancelled')).toBeVisible({ timeout: 5_000 });

      // ── Survives reload: gone from Requested, present on Declined ──────
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { level: 1 }).first().waitFor({ timeout: 25_000 });

      await page.getByRole('tab', { name: 'Requested', exact: true }).click();
      await expect(page.getByText(JOB_TITLE, { exact: true })).toHaveCount(0);

      await page.getByRole('tab', { name: 'Declined', exact: true }).click();
      await expect(page.getByText(JOB_TITLE, { exact: true })).toHaveCount(1);
    } finally {
      await admin.from('referrals').delete().eq('id', seedId);
    }
  });
});
