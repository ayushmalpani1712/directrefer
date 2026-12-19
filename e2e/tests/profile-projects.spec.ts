import { test, expect } from '../fixtures/test';
import { TEST_USERS } from '../fixtures/auth';
import { createClient } from '@supabase/supabase-js';

/**
 * Regression test for BUG-005: profile project edit/delete silently loses data.
 *
 * handleEditProject used to fire TWO concurrent full-column writes (remove + add)
 * from one gesture, both payloads derived from the same base array — last writer
 * wins, so the column ends up either [] (remove landed last) or [old, new]
 * (add landed last). Expected: an edit is a single atomic replace.
 */

const PROBE = 'P5Fix Probe';
const PROBE_V2 = 'P5Fix Probe v2';

const admin = createClient(
  process.env.VITE_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY as string,
);

async function studentId(): Promise<string> {
  const { data } = await admin.auth.admin.listUsers();
  const u = data?.users.find((x) => x.email === TEST_USERS.student.email);
  if (!u) throw new Error(`student test user not found: ${TEST_USERS.student.email}`);
  return u.id;
}

async function readProjects(uid: string): Promise<{ name: string }[]> {
  const { data, error } = await admin
    .from('profiles_job_seeker')
    .select('projects')
    .eq('user_id', uid)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const raw = data?.projects;
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function pollProjects(uid: string, pred: (p: { name: string }[]) => boolean, timeoutMs = 12_000): Promise<{ name: string }[]> {
  const t0 = Date.now();
  let last: { name: string }[] = [];
  while (Date.now() - t0 < timeoutMs) {
    last = await readProjects(uid);
    if (pred(last)) return last;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`projects predicate not met within ${timeoutMs}ms; last=${JSON.stringify(last)}`);
}

test.describe('Profile projects CRUD persistence (BUG-005)', () => {
  test('add → edit → delete each persist exactly (edit is atomic: no lost row, no duplicate)', async ({ studentPage: page }) => {
    const uid = await studentId();

    // Clean slate: remove probe leftovers from any previous failed run
    const baselineAll = await readProjects(uid);
    const cleaned = baselineAll.filter((p) => !p.name.startsWith(PROBE));
    if (cleaned.length !== baselineAll.length) {
      await admin.from('profiles_job_seeker').update({ projects: JSON.stringify(cleaned) }).eq('user_id', uid);
    }
    const baseline = cleaned;

    await page.goto('/job-seeker/profile');
    await page.waitForLoadState('domcontentloaded');

    // Cookie banner (may render after first paint)
    const accept = page.getByRole('button', { name: 'Accept', exact: true });
    await accept.waitFor({ state: 'visible', timeout: 8_000 }).catch(() => {});
    if (await accept.isVisible().catch(() => false)) await accept.click();

    // Wait for the profile shell, then enter edit mode only if in view mode
    // (draft restore can land the page directly in edit mode — no Edit Profile button)
    await page.getByRole('tab', { name: 'About', exact: true }).waitFor({ timeout: 25_000 });
    const editBtn = page.getByRole('button', { name: 'Edit Profile' });
    if (await editBtn.isVisible().catch(() => false)) await editBtn.click();

    await page.getByRole('tab', { name: 'Projects', exact: true }).click();
    const panel = page.locator('[role="tabpanel"]:visible');

    // ── ADD ───────────────────────────────────────────────
    await panel.getByRole('button', { name: 'Add project' }).click();
    await panel.getByPlaceholder('Project name *').fill(PROBE);
    await panel.getByPlaceholder('Description').last().fill('BUG-005 regression probe');
    await panel.getByPlaceholder('Tags (comma-separated)').fill('qa, regression');
    await panel.getByRole('button', { name: 'Add', exact: true }).click();

    await pollProjects(uid, (p) => p.some((x) => x.name === PROBE));
    expect((await readProjects(uid)).map((x) => x.name)).toEqual([...baseline.map((x) => x.name), PROBE]);

    // ── EDIT (the failing operation pre-fix) ──────────────
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: 'About', exact: true }).waitFor({ timeout: 25_000 });
    const editBtn2 = page.getByRole('button', { name: 'Edit Profile' });
    if (await editBtn2.isVisible().catch(() => false)) await editBtn2.click();
    await page.getByRole('tab', { name: 'Projects', exact: true }).click();

    await panel.locator('button:has(svg.lucide-pencil)').first().click();
    await panel.getByPlaceholder('Project name *').fill(PROBE_V2);
    await panel.getByRole('button', { name: 'Save', exact: true }).click();

    // Let both racing PATCHes (pre-fix) or the single PATCH (post-fix) settle
    await page.waitForTimeout(2_500);

    // ── THE CRUX: reload and assert the exact column value ─
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: 'Projects', exact: true }).click();
    const afterEdit = await readProjects(uid);
    const names = afterEdit.map((x) => x.name);
    expect(names.sort()).toEqual([...baseline.map((x) => x.name), PROBE_V2].sort());

    // Stable across a second read (no delayed stale write landing afterwards)
    await page.waitForTimeout(1_500);
    expect((await readProjects(uid)).map((x) => x.name).sort()).toEqual(names.sort());

    // ── DELETE ────────────────────────────────────────────
    const row = panel.locator('button:has(svg.lucide-trash-2)').first();
    if (await row.isVisible().catch(() => false)) {
      await row.click();
      await page.locator('div.fixed').getByRole('button', { name: 'Remove', exact: true }).click();
      await pollProjects(uid, (p) => !p.some((x) => x.name === PROBE_V2));
    }
    expect((await readProjects(uid)).map((x) => x.name).sort()).toEqual(baseline.map((x) => x.name).sort());
  });
});
