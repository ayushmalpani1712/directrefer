import { test, expect } from '../fixtures/test';
import { TEST_USERS } from '../fixtures/auth';
import { createClient } from '@supabase/supabase-js';

/**
 * Regression tests for BUG-015: cross-role messaging.
 *
 * The app keyed conversations by role_context (SELECT + INSERT) while the
 * table has unique(user_a_id, user_b_id) — pair only. Consequences:
 *  1. fetchConversations role filter hides the other side's thread → empty list,
 *     dead ?conversation= deep link;
 *  2. findOrCreateConversation misses the existing pair row, INSERTs, gets a
 *     409, role-filtered retry misses again → null → Message button no-ops.
 *
 * Expected: one conversation per pair is visible and usable from BOTH sides,
 * and a reply round-trips.
 */

const admin = createClient(
  process.env.VITE_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY as string,
);

const TS = Date.now();

async function userId(email: string): Promise<string> {
  const { data } = await admin.auth.admin.listUsers();
  const u = data?.users.find((x) => x.email === email);
  if (!u) throw new Error(`test user not found: ${email}`);
  return u.id;
}

async function pairConversation(a: string, b: string): Promise<string> {
  const [lo, hi] = a < b ? [a, b] : [b, a];
  const { data } = await admin
    .from('conversations')
    .select('id')
    .eq('user_a_id', lo)
    .eq('user_b_id', hi)
    .maybeSingle();
  if (!data) throw new Error('e2e pair conversation missing');
  return data.id;
}

async function seedMessage(conversationId: string, senderId: string, content: string): Promise<void> {
  const { error } = await admin.from('messages').insert({
    conversation_id: conversationId,
    sender_id: senderId,
    content,
    kind: 'text',
  });
  if (error) throw new Error(`seed message failed: ${error.message}`);
}

async function messageExists(conversationId: string, senderId: string, content: string): Promise<boolean> {
  const { data, error } = await admin
    .from('messages')
    .select('id')
    .eq('conversation_id', conversationId)
    .eq('sender_id', senderId)
    .eq('content', content)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
}

async function deleteMyMessages(conversationId: string, contents: string[]): Promise<void> {
  await admin.from('messages').delete().eq('conversation_id', conversationId).in('content', contents);
}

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

test.describe('Cross-role messaging (BUG-015)', () => {
  test('professional sees a student-created thread, replies from ReferralInbox, reply round-trips', async ({
    studentPage,
    professionalPage,
  }) => {
    const student = await userId(TEST_USERS.student.email);
    const professional = await userId(TEST_USERS.professional.email);
    const convId = await pairConversation(student, professional);

    const SEED = `SEED-A-${TS} cross-role seed from student`;
    const PONG = `PONG-A-${TS} reply from professional`;
    await seedMessage(convId, student, SEED);

    const bad409: number[] = [];
    professionalPage.on('response', (r) => {
      if (r.url().includes('/rest/v1/conversations') && r.request().method() === 'POST' && r.status() === 409) {
        bad409.push(r.status());
      }
    });

    try {
      // ── 1. The professional's list shows the student's thread ─────────
      await professionalPage.goto('/professional/messages');
      await dismissOverlays(professionalPage);
      const listItem = professionalPage.getByRole('button', { name: /E2E Test Student/ });
      await expect(listItem).toBeVisible({ timeout: 20_000 });
      await expect(listItem).toContainText(SEED);

      // ── 2. Thread opens (auto-selected) with composer ─────────────────
      const composer = professionalPage.locator('input[placeholder^="Message"]');
      await expect(composer).toBeVisible({ timeout: 10_000 });
      await expect(professionalPage.getByText(SEED).first()).toBeVisible();

      // ── 3. Deep link opens the thread ─────────────────────────────────
      await professionalPage.goto(`/professional/messages?conversation=${convId}`);
      await expect(composer).toBeVisible({ timeout: 15_000 });
      await expect(professionalPage.getByText(SEED).first()).toBeVisible();

      // ── 4. ReferralInbox Message button navigates into the thread ────
      await professionalPage.goto('/professional/referrals');
      await dismissOverlays(professionalPage);
      // Default tab is "New" (empty) — the accepted rows live on the Accepted tab
      await professionalPage.getByRole('tab', { name: /^Accepted/ }).click();
      const inboxMessageBtn = professionalPage.getByRole('button', { name: 'Message', exact: true }).first();
      await inboxMessageBtn.waitFor({ timeout: 25_000 });
      await inboxMessageBtn.click();
      await professionalPage.waitForURL(/\/professional\/messages/, { timeout: 20_000 });
      await expect(professionalPage.locator('input[placeholder^="Message"]')).toBeVisible({ timeout: 15_000 });
      await expect(professionalPage.getByText(SEED).first()).toBeVisible();

      // ── 5. Professional replies ───────────────────────────────────────
      await professionalPage.locator('input[placeholder^="Message"]').fill(PONG);
      await professionalPage.locator('input[placeholder^="Message"]').press('Enter');
      await expect
        .poll(async () => messageExists(convId, professional, PONG), { timeout: 12_000, intervals: [500] })
        .toBe(true);

      // ── 6. Round-trip: the student sees the reply ─────────────────────
      await studentPage.goto('/job-seeker/messages');
      await dismissOverlays(studentPage);
      await expect(studentPage.getByText(PONG).first()).toBeVisible({ timeout: 20_000 });

      // No duplicate-pair 409 anywhere along the way
      expect(bad409).toEqual([]);
    } finally {
      await deleteMyMessages(convId, [SEED, PONG]);
    }
  });

  test('student sees a professional-created thread and the reply round-trips back', async ({
    studentPage,
    professionalPage,
  }) => {
    const student = await userId(TEST_USERS.student.email);
    const professional = await userId(TEST_USERS.professional.email);
    const convId = await pairConversation(student, professional);

    // Simulate the mirror case: the pair row created from the professional's
    // perspective (role_context=PROFESSIONAL) — the student's role filter used
    // to hide exactly this row. Restored in finally.
    const SEED = `SEED-B-${TS} cross-role seed from professional`;
    const PONG = `PONG-B-${TS} reply from student`;
    await admin.from('conversations').update({ role_context: 'PROFESSIONAL' }).eq('id', convId);
    await seedMessage(convId, professional, SEED);

    try {
      await studentPage.goto('/job-seeker/messages');
      await dismissOverlays(studentPage);
      const listItem = studentPage.getByRole('button', { name: /E2E Test Professional/ });
      await expect(listItem).toBeVisible({ timeout: 20_000 });
      await expect(listItem).toContainText(SEED);

      const composer = studentPage.locator('input[placeholder^="Message"]');
      await expect(composer).toBeVisible({ timeout: 10_000 });

      await studentPage.locator('input[placeholder^="Message"]').fill(PONG);
      await studentPage.locator('input[placeholder^="Message"]').press('Enter');
      await expect
        .poll(async () => messageExists(convId, student, PONG), { timeout: 12_000, intervals: [500] })
        .toBe(true);

      // Round-trip: the professional sees the student's reply
      await professionalPage.goto('/professional/messages');
      await dismissOverlays(professionalPage);
      await expect(professionalPage.getByText(PONG).first()).toBeVisible({ timeout: 20_000 });
    } finally {
      await deleteMyMessages(convId, [SEED, PONG]);
      await admin.from('conversations').update({ role_context: 'JOB_SEEKER' }).eq('id', convId);
    }
  });
});
