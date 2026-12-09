import type { Page, Locator } from '@playwright/test';
import { expect } from '@playwright/test';
import { test } from '../fixtures/test';
import { TEST_USERS } from '../fixtures/auth';

/**
 * Profile write-path wiring: edit a field in the UI -> it must land in the
 * profiles_* table (verified with a service-role read) AND render again after
 * a full page reload (verified through the app's own read path).
 *
 * A leftover server-side draft (profile_drafts) re-opens the edit form on load,
 * so drafts are cleared around each step to keep the read-back genuine.
 * The original value is restored at the end so fixtures stay pristine.
 */

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://ecdqnysmosxmojhvxbdu.supabase.co';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const authHeaders = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  'Content-Type': 'application/json',
};

async function restSelect(table: string, column: string, filter: string): Promise<unknown> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=${column}&${filter}`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
  });
  if (!res.ok) throw new Error(`${table} read failed: ${res.status}`);
  const rows = (await res.json()) as Record<string, unknown>[];
  return rows[0]?.[column] ?? null;
}

async function restPatch(table: string, filter: string, body: Record<string, unknown>, method = 'PATCH') {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${filter}`, {
    method,
    headers: { ...authHeaders, Prefer: 'return=minimal' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${table} ${method} failed: ${res.status}`);
}

async function clearDraft(userId: string) {
  await restPatch('profile_drafts', `user_id=eq.${userId}`, {}, 'DELETE');
}

async function waitForDbValue(table: string, column: string, filter: string, expected: string) {
  await expect
    .poll(async () => restSelect(table, column, filter), {
      timeout: 10_000,
      message: `${table}.${column} never became "${expected}"`,
    })
    .toBe(expected);
}

async function userIdByEmail(email: string): Promise<string> {
  const id = (await restSelect('users', 'id', `email=eq.${email}`)) as string | null;
  expect(id, `${email} exists in public.users`).toBeTruthy();
  return id as string;
}

async function startEdit(page: Page, field: Locator) {
  if (await field.isVisible().catch(() => false)) return;
  const editBtn = page.getByRole('button', { name: /edit profile/i }).first();
  await expect(editBtn, 'Edit Profile button visible').toBeVisible({ timeout: 10_000 });
  await editBtn.click();
  await expect(field, 'edit field visible after clicking Edit').toBeVisible();
}

async function saveAndVerify(
  page: Page,
  table: string,
  column: string,
  userId: string,
  marker: string
) {
  await page.getByRole('button', { name: /^save$/i }).first().click();

  // 1. the write actually reached the profiles_* table
  await waitForDbValue(table, column, `user_id=eq.${userId}`, marker);

  // 2. the app reads it back on a cold load (no draft to mask the value)
  await clearDraft(userId);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  await expect(page.getByText(marker).first(), 'marker rendered after reload').toBeVisible();
}

test.describe('profile write wiring', () => {
  test('student: headline edit reaches profiles_job_seeker and renders after reload', async ({ studentPage: page }) => {
    const marker = `WiringJS${Date.now()}`;
    const userId = await userIdByEmail(TEST_USERS.student.email);
    const original = await restSelect('profiles_job_seeker', 'headline', `user_id=eq.${userId}`);

    await clearDraft(userId);
    await page.goto('/job-seeker/profile', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    const headline = page.locator('input[placeholder="e.g. Software Engineer | React & Node.js"]');
    await startEdit(page, headline);
    await expect(headline).toBeVisible();
    await headline.fill(marker);

    await saveAndVerify(page, 'profiles_job_seeker', 'headline', userId, marker);

    await restPatch('profiles_job_seeker', `user_id=eq.${userId}`, { headline: original });
  });

  test('professional: designation edit reaches profiles_professional and renders after reload', async ({ professionalPage: page }) => {
    const marker = `WiringPro${Date.now()}`;
    const userId = await userIdByEmail(TEST_USERS.professional.email);
    const original = await restSelect('profiles_professional', 'job_title', `user_id=eq.${userId}`);

    await clearDraft(userId);
    await page.goto('/professional/profile', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    const title = page.locator('input[placeholder="Professional title"]');
    await startEdit(page, title);
    await expect(title).toBeVisible();
    await title.fill(marker);

    await saveAndVerify(page, 'profiles_professional', 'job_title', userId, marker);

    await restPatch('profiles_professional', `user_id=eq.${userId}`, { job_title: original });
  });

  test('recruiter: company name edit reaches profiles_recruiter and renders after reload', async ({ recruiterPage: page }) => {
    const marker = `WiringRec${Date.now()}`;
    const userId = await userIdByEmail(TEST_USERS.recruiter.email);
    const original = await restSelect('profiles_recruiter', 'company_name', `user_id=eq.${userId}`);
    const originalLinkedin = await restSelect('users', 'linkedin', `id=eq.${userId}`);

    await clearDraft(userId);
    await page.goto('/recruiter/profile', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    const companyName = page.locator('input[placeholder="Company name"]').first();
    await startEdit(page, companyName);
    await expect(companyName).toBeVisible();
    await companyName.fill(marker);
    const linkedin = page.locator('input[placeholder="e.g. linkedin.com/company/acme"]').first();
    const linkedinUrl = `https://linkedin.com/company/wiring${Date.now()}`;
    await linkedin.fill(linkedinUrl);

    await saveAndVerify(page, 'profiles_recruiter', 'company_name', userId, marker);

    // the LinkedIn URL lives on users.linkedin (profiles_recruiter has no such column)
    await expect
      .poll(async () => restSelect('users', 'linkedin', `id=eq.${userId}`), {
        timeout: 10_000,
        message: 'users.linkedin never received the LinkedIn URL',
      })
      .toBe(linkedinUrl);

    await restPatch('profiles_recruiter', `user_id=eq.${userId}`, { company_name: original });
    await restPatch('users', `id=eq.${userId}`, { linkedin: originalLinkedin });
  });
});
