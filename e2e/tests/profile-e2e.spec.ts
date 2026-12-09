import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { test } from '../fixtures/test';
import { TEST_USERS } from '../fixtures/auth';
import {
  clearDraft,
  restPatch,
  restSelect,
  userIdByEmail,
  waitForDbContains,
  waitForDbValue,
} from '../fixtures/db';

/**
 * Full profile e2e: every editable section of the three profile pages
 * (student / professional / recruiter) is exercised through the UI, then
 * proven two ways - a service-role read of the target column, and a cold
 * reload (drafts cleared) where the app must render the value back.
 * Original values are restored at the end of each test.
 */

const ts = Date.now();
const VIEWPORT = { width: 1280, height: 900 };

async function openProfile(page: Page, path: string, userId: string) {
  await clearDraft(userId);
  await page.setViewportSize(VIEWPORT);
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await dismissCookies(page);
}

async function dismissCookies(page: Page) {
  const accept = page.getByRole('button', { name: /^accept$/i }).first();
  if (await accept.isVisible().catch(() => false)) {
    await accept.click().catch(() => undefined);
  }
}

async function coldReload(page: Page, userId: string) {
  await clearDraft(userId);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3500);
}

async function startEdit(page: Page, field: Locator) {
  try {
    await expect(field).toBeVisible({ timeout: 5000 });
    return;
  } catch {
    const editBtn = page.getByRole('button', { name: /edit profile/i }).first();
    await expect(editBtn, 'Edit Profile button visible').toBeVisible({ timeout: 10_000 });
    await editBtn.click();
    await expect(field, 'edit field visible after clicking Edit').toBeVisible({ timeout: 15_000 });
  }
}

function saveButton(scope: Page | Locator) {
  return scope.getByRole('button', { name: /^save$/i }).first();
}

async function openShadcnCardEdit(page: Page, title: RegExp): Promise<Locator> {
  const cards = page.locator('[data-slot="card"]');
  let index = -1;
  for (let attempt = 0; attempt < 15 && index < 0; attempt++) {
    const count = await cards.count();
    for (let i = 0; i < count; i++) {
      const card = cards.nth(i);
      const cardTitle = ((await card.locator('[data-slot="card-title"]').first().textContent().catch(() => null)) ?? '').trim();
      if (!title.test(cardTitle)) continue;
      if ((await card.locator('button[data-slot="card-action"]').count()) === 0) continue;
      index = i;
      break;
    }
    if (index < 0) await page.waitForTimeout(1000);
  }
  expect(index, `card titled ${title} with an edit action`).toBeGreaterThanOrEqual(0);
  const card = cards.nth(index);
  await card.locator('button[data-slot="card-action"]').click();
  return card;
}

function plainCard(page: Page, title: string): Locator {
  return page
    .locator(`xpath=//span[normalize-space(.)=${JSON.stringify(title)}]/ancestor::div[3]`)
    .first();
}

function plainCardEdit(page: Page, title: string): Locator {
  return plainCard(page, title).getByRole('button', { name: /^edit$/i }).first();
}

test.describe('profile e2e', () => {
  test.beforeEach(() => {
    test.setTimeout(120_000);
  });

  test('student: header fields (name, headline, location, links) persist and render', async ({ studentPage: page }) => {
    const userId = await userIdByEmail(TEST_USERS.student.email);
    const orig = {
      full_name: await restSelect('users', 'full_name', `id=eq.${userId}`),
      city: await restSelect('users', 'city', `id=eq.${userId}`),
      state: await restSelect('users', 'state', `id=eq.${userId}`),
      headline: await restSelect('profiles_job_seeker', 'headline', `user_id=eq.${userId}`),
      portfolio_url: await restSelect('profiles_job_seeker', 'portfolio_url', `user_id=eq.${userId}`),
      github_url: await restSelect('profiles_job_seeker', 'github_url', `user_id=eq.${userId}`),
    };

    await openProfile(page, '/job-seeker/profile', userId);

    const name = `Wiring Student ${ts}`;
    const headline = `Wiring headline ${ts}`;
    const city = `WiringCity${ts % 100000}`;

    const nameInput = page.locator('input[placeholder="Your full name"]');
    await startEdit(page, nameInput);
    await nameInput.fill(name);
    await page.locator('input[placeholder="e.g. Software Engineer | React & Node.js"]').fill(headline);
    await page.locator('input[placeholder="e.g. Pune, India"]').fill(`${city}, WiringState`);
    await page.locator('input[placeholder="e.g. linkedin.com/in/yourname"]').fill(`https://linkedin.com/in/wiring${ts}`);
    await page.locator('input[placeholder="e.g. github.com/yourname"]').fill(`https://github.com/wiring${ts}`);
    await saveButton(page).click();

    await waitForDbValue('users', 'full_name', `id=eq.${userId}`, name);
    await waitForDbValue('users', 'city', `id=eq.${userId}`, city);
    await waitForDbValue('users', 'state', `id=eq.${userId}`, 'WiringState');
    await waitForDbValue('profiles_job_seeker', 'headline', `user_id=eq.${userId}`, headline);
    await waitForDbContains('profiles_job_seeker', 'portfolio_url', `user_id=eq.${userId}`, `wiring${ts}`);
    await waitForDbContains('profiles_job_seeker', 'github_url', `user_id=eq.${userId}`, `wiring${ts}`);

    await coldReload(page, userId);
    await expect(page.getByText(name).first(), 'name rendered after reload').toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(headline).first(), 'headline rendered after reload').toBeVisible({ timeout: 15_000 });

    await restPatch('users', `id=eq.${userId}`, { full_name: orig.full_name, city: orig.city, state: orig.state });
    await restPatch('profiles_job_seeker', `user_id=eq.${userId}`, {
      headline: orig.headline,
      portfolio_url: orig.portfolio_url,
      github_url: orig.github_url,
    });
  });

  test('student: clearing a field persists (empty value is written, not skipped)', async ({ studentPage: page }) => {
    const userId = await userIdByEmail(TEST_USERS.student.email);
    const original = await restSelect('profiles_job_seeker', 'portfolio_url', `user_id=eq.${userId}`);
    const url = `https://linkedin.com/in/wiringclear${ts}`;

    await openProfile(page, '/job-seeker/profile', userId);

    const linkedin = page.locator('input[placeholder="e.g. linkedin.com/in/yourname"]');
    await startEdit(page, linkedin);
    await linkedin.fill(url);
    await saveButton(page).click();
    await waitForDbValue('profiles_job_seeker', 'portfolio_url', `user_id=eq.${userId}`, url);

    await startEdit(page, linkedin);
    await linkedin.fill('');
    await saveButton(page).click();
    await waitForDbValue('profiles_job_seeker', 'portfolio_url', `user_id=eq.${userId}`, '');

    await coldReload(page, userId);
    await expect(page.locator('a[href*="wiringclear"]'), 'cleared LinkedIn link is gone after reload').toHaveCount(0);

    await restPatch('profiles_job_seeker', `user_id=eq.${userId}`, { portfolio_url: original });
  });

  test('student: career preferences persist and render', async ({ studentPage: page }) => {
    const userId = await userIdByEmail(TEST_USERS.student.email);
    const orig = {
      preferred_role: await restSelect('profiles_job_seeker', 'preferred_role', `user_id=eq.${userId}`),
      preferred_companies: await restSelect('profiles_job_seeker', 'preferred_companies', `user_id=eq.${userId}`),
      languages: await restSelect('profiles_job_seeker', 'languages', `user_id=eq.${userId}`),
    };

    let careerCols = true;
    let origInterests: unknown = null;
    let origSalary: unknown = null;
    try {
      origInterests = await restSelect('profiles_job_seeker', 'career_interests', `user_id=eq.${userId}`);
      origSalary = await restSelect('profiles_job_seeker', 'expected_salary', `user_id=eq.${userId}`);
    } catch {
      careerCols = false;
    }

    await openProfile(page, '/job-seeker/profile', userId);

    const role = `WiringRole${ts % 100000}`;
    const company = `WiringCo${ts % 100000}`;
    const interest = `WiringInterest${ts % 100000}`;
    const salary = `${ts % 100}-99 LPA`;
    const language = `WiringLang${ts % 100000}`;

    await plainCardEdit(page, 'Career Preferences').click();
    const card = plainCard(page, 'Career Preferences');
    await card.locator('input[placeholder="e.g. Frontend Engineer, PM"]').fill(role);
    await card.locator('input[placeholder="e.g. Google, Microsoft"]').fill(company);
    await card.locator('input[placeholder="e.g. AI, Cloud Computing"]').fill(interest);
    await card.locator('input[placeholder="e.g. 8-12 LPA"]').fill(salary);
    await card.locator('input[placeholder="e.g. English, Hindi"]').fill(language);
    await saveButton(card).click();

    await waitForDbValue('profiles_job_seeker', 'preferred_role', `user_id=eq.${userId}`, role);
    await waitForDbContains('profiles_job_seeker', 'preferred_companies', `user_id=eq.${userId}`, company);
    await waitForDbContains('profiles_job_seeker', 'languages', `user_id=eq.${userId}`, language);

    if (careerCols) {
      await waitForDbContains('profiles_job_seeker', 'career_interests', `user_id=eq.${userId}`, interest);
      await waitForDbValue('profiles_job_seeker', 'expected_salary', `user_id=eq.${userId}`, salary);
    }

    await coldReload(page, userId);
    const after = plainCard(page, 'Career Preferences');
    await expect(after.getByText(role, { exact: true }).first(), 'preferred role rendered after reload').toBeVisible({ timeout: 15_000 });
    await expect(after.getByText(company, { exact: true }).first(), 'preferred company rendered after reload').toBeVisible({ timeout: 15_000 });
    await expect(after.getByText(language, { exact: true }).first(), 'language rendered after reload').toBeVisible({ timeout: 15_000 });

    if (careerCols) {
      await expect(after.getByText(interest, { exact: true }).first(), 'career interests rendered after reload').toBeVisible({ timeout: 15_000 });
      await expect(after.getByText(salary, { exact: true }).first(), 'expected salary rendered after reload').toBeVisible({ timeout: 15_000 });
    } else {
      // database/58-career-prefs-columns.sql not applied yet: the two fields stay in-memory
      await expect(
        after.getByText('Not set').first(),
        'KNOWN GAP: career interests + expected salary need database/58-career-prefs-columns.sql'
      ).toBeVisible({ timeout: 15_000 });
    }

    await restPatch('profiles_job_seeker', `user_id=eq.${userId}`, {
      preferred_role: orig.preferred_role,
      preferred_companies: orig.preferred_companies,
      languages: orig.languages,
      ...(careerCols ? { career_interests: origInterests, expected_salary: origSalary } : {}),
    });
  });

  test('student: job preferences (notice period, work preference, why-fit) persist and render', async ({ studentPage: page }) => {
    const userId = await userIdByEmail(TEST_USERS.student.email);
    const orig = {
      notice_period: await restSelect('profiles_job_seeker', 'notice_period', `user_id=eq.${userId}`),
      work_preference: await restSelect('profiles_job_seeker', 'work_preference', `user_id=eq.${userId}`),
      why_me: await restSelect('profiles_job_seeker', 'why_me', `user_id=eq.${userId}`),
    };

    await openProfile(page, '/job-seeker/profile', userId);

    const whyFit = `Wiring why fit ${ts}`;
    await plainCardEdit(page, 'Job Preferences').click();
    const card = plainCard(page, 'Job Preferences');
    await card.locator('select').nth(0).selectOption({ label: 'Within 30 days' });
    await card.locator('select').nth(1).selectOption({ label: 'Remote' });
    await card.locator('textarea').fill(whyFit);
    await saveButton(card).click();

    await waitForDbValue('profiles_job_seeker', 'notice_period', `user_id=eq.${userId}`, 'Within 30 days');
    await waitForDbValue('profiles_job_seeker', 'work_preference', `user_id=eq.${userId}`, 'Remote');
    await waitForDbValue('profiles_job_seeker', 'why_me', `user_id=eq.${userId}`, whyFit);

    await coldReload(page, userId);
    const after = plainCard(page, 'Job Preferences');
    await expect(after.getByText('Within 30 days'), 'notice period rendered after reload').toBeVisible({ timeout: 15_000 });
    await expect(after.getByText('Remote', { exact: true }), 'work preference rendered after reload').toBeVisible({ timeout: 15_000 });
    await expect(after.getByText(whyFit), 'why-fit rendered after reload').toBeVisible({ timeout: 15_000 });

    await restPatch('profiles_job_seeker', `user_id=eq.${userId}`, {
      notice_period: orig.notice_period,
      work_preference: orig.work_preference,
      why_me: orig.why_me,
    });
  });

  test('professional: header fields (name, title, company, location, industry, college, links) persist and render', async ({ professionalPage: page }) => {
    const userId = await userIdByEmail(TEST_USERS.professional.email);
    const orig = {
      full_name: await restSelect('users', 'full_name', `id=eq.${userId}`),
      city: await restSelect('users', 'city', `id=eq.${userId}`),
      state: await restSelect('users', 'state', `id=eq.${userId}`),
      linkedin: await restSelect('users', 'linkedin', `id=eq.${userId}`),
      job_title: await restSelect('profiles_professional', 'job_title', `user_id=eq.${userId}`),
      company_name: await restSelect('profiles_professional', 'company_name', `user_id=eq.${userId}`),
      department: await restSelect('profiles_professional', 'department', `user_id=eq.${userId}`),
      college: await restSelect('profiles_professional', 'college', `user_id=eq.${userId}`),
      github_url: await restSelect('profiles_professional', 'github_url', `user_id=eq.${userId}`),
    };

    await openProfile(page, '/professional/profile', userId);

    const name = `Wiring Pro ${ts}`;
    const title = `Wiring Title ${ts % 100000}`;
    const company = `WiringCorp${ts % 100000}`;
    const city = `WiringCity${ts % 100000}`;
    const department = `WiringDept${ts % 100000}`;
    const college = `Wiring College ${ts % 100000}`;
    const linkedinUrl = `https://linkedin.com/in/wiringpro${ts}`;
    const githubUrl = `https://github.com/wiringpro${ts}`;

    const nameInput = page.locator('input[placeholder="Your full name"]');
    await startEdit(page, nameInput);
    await nameInput.fill(name);
    await page.locator('input[placeholder="Professional title"]').fill(title);
    await page.locator('input[placeholder="Company"]').fill(company);
    await page.locator('input[placeholder="e.g. Pune, India"]').fill(`${city}, WiringState`);
    await page.locator('input[placeholder="e.g. Engineering, Product, Design"]').fill(department);
    await page.locator('input[placeholder="College (for affinity matching)"]').fill(college);
    await page.locator('input[placeholder="linkedin.com/in/yourname"]').fill(linkedinUrl);
    await page.locator('input[placeholder="github.com/yourname"]').fill(githubUrl);
    await saveButton(page).click();

    await waitForDbValue('users', 'full_name', `id=eq.${userId}`, name);
    await waitForDbValue('users', 'city', `id=eq.${userId}`, city);
    await waitForDbValue('users', 'linkedin', `id=eq.${userId}`, linkedinUrl);
    await waitForDbValue('profiles_professional', 'job_title', `user_id=eq.${userId}`, title);
    await waitForDbValue('profiles_professional', 'company_name', `user_id=eq.${userId}`, company);
    await waitForDbValue('profiles_professional', 'department', `user_id=eq.${userId}`, department);
    await waitForDbValue('profiles_professional', 'college', `user_id=eq.${userId}`, college);
    await waitForDbContains('profiles_professional', 'github_url', `user_id=eq.${userId}`, `wiringpro${ts}`);

    await coldReload(page, userId);
    await expect(page.getByText(name).first(), 'name rendered after reload').toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(title).first(), 'title rendered after reload').toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(company).first(), 'company rendered after reload').toBeVisible({ timeout: 15_000 });

    await restPatch('users', `id=eq.${userId}`, {
      full_name: orig.full_name,
      city: orig.city,
      state: orig.state,
      linkedin: orig.linkedin,
    });
    await restPatch('profiles_professional', `user_id=eq.${userId}`, {
      job_title: orig.job_title,
      company_name: orig.company_name,
      department: orig.department,
      college: orig.college,
      github_url: orig.github_url,
    });
  });

  test('professional: About/bio persists and renders', async ({ professionalPage: page }) => {
    const userId = await userIdByEmail(TEST_USERS.professional.email);
    const orig = await restSelect('profiles_professional', 'bio', `user_id=eq.${userId}`);

    await openProfile(page, '/professional/profile', userId);

    const bio = `Wiring bio ${ts} - shipped by the profile e2e suite.`;
    const card = await openShadcnCardEdit(page, /^About$/);
    await card.locator('textarea').fill(bio);
    await saveButton(card).click();

    await waitForDbValue('profiles_professional', 'bio', `user_id=eq.${userId}`, bio);

    await coldReload(page, userId);
    await expect(page.getByText(bio).first(), 'bio rendered after reload').toBeVisible({ timeout: 15_000 });

    await restPatch('profiles_professional', `user_id=eq.${userId}`, { bio: orig });
  });

  test('professional: adding a skill persists and renders', async ({ professionalPage: page }) => {
    const userId = await userIdByEmail(TEST_USERS.professional.email);
    const orig = await restSelect('profiles_professional', 'skills', `user_id=eq.${userId}`);

    await openProfile(page, '/professional/profile', userId);

    const skill = `WiringSkill${ts % 100000}`;
    const card = await openShadcnCardEdit(page, /Skills & technologies/);
    const input = card.locator('input[placeholder="Skill name"]');
    await expect(input).toBeVisible({ timeout: 15_000 });
    await input.fill(skill);
    await input.press('Enter');

    await waitForDbContains('profiles_professional', 'skills', `user_id=eq.${userId}`, skill);

    await coldReload(page, userId);
    await expect(page.getByText(skill, { exact: true }).first(), 'skill rendered after reload').toBeVisible({ timeout: 15_000 });

    await restPatch('profiles_professional', `user_id=eq.${userId}`, { skills: orig });
  });

  test('recruiter: header fields (company, industry, website, LinkedIn) persist and render', async ({ recruiterPage: page }) => {
    const userId = await userIdByEmail(TEST_USERS.recruiter.email);
    const orig = {
      company_name: await restSelect('profiles_recruiter', 'company_name', `user_id=eq.${userId}`),
      hiring_department: await restSelect('profiles_recruiter', 'hiring_department', `user_id=eq.${userId}`),
      company_website: await restSelect('profiles_recruiter', 'company_website', `user_id=eq.${userId}`),
      linkedin: await restSelect('users', 'linkedin', `id=eq.${userId}`),
    };

    await openProfile(page, '/recruiter/profile', userId);

    const company = `Wiring Rec Co ${ts}`;
    const industry = `WiringIndustry${ts % 100000}`;
    const website = `wiringrec${ts % 100000}.com`;
    const linkedinUrl = `https://linkedin.com/company/wiringrec${ts}`;

    const companyInput = page.locator('input[placeholder="Company name"]').first();
    await startEdit(page, companyInput);
    await companyInput.fill(company);
    await page.locator('input[placeholder="e.g. Technology"]').first().fill(industry);
    await page.locator('input[placeholder="e.g. acme.com"]').first().fill(website);
    await page.locator('input[placeholder="e.g. linkedin.com/company/acme"]').first().fill(linkedinUrl);
    await saveButton(page).click();

    await waitForDbValue('profiles_recruiter', 'company_name', `user_id=eq.${userId}`, company);
    await waitForDbValue('profiles_recruiter', 'hiring_department', `user_id=eq.${userId}`, industry);
    await waitForDbValue('profiles_recruiter', 'company_website', `user_id=eq.${userId}`, website);
    await waitForDbValue('users', 'linkedin', `id=eq.${userId}`, linkedinUrl);

    await coldReload(page, userId);
    await expect(page.getByText(company).first(), 'company name rendered after reload').toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(industry).first(), 'industry rendered after reload').toBeVisible({ timeout: 15_000 });

    await restPatch('profiles_recruiter', `user_id=eq.${userId}`, {
      company_name: orig.company_name,
      hiring_department: orig.hiring_department,
      company_website: orig.company_website,
    });
    await restPatch('users', `id=eq.${userId}`, { linkedin: orig.linkedin });
  });

  test('recruiter: About (description + highlights) persists and renders', async ({ recruiterPage: page }) => {
    const userId = await userIdByEmail(TEST_USERS.recruiter.email);
    const orig = {
      description: await restSelect('profiles_recruiter', 'company_description', `user_id=eq.${userId}`),
      highlights: await restSelect('profiles_recruiter', 'company_highlights', `user_id=eq.${userId}`),
    };

    await openProfile(page, '/recruiter/profile', userId);

    const description = `Wiring company overview ${ts}`;
    const highlight = `WiringH${ts % 100000}`;
    const card = await openShadcnCardEdit(page, /^About\b/);
    await card.locator('textarea').fill(description);
    await card.locator('input[placeholder="Separate highlights with commas..."]').fill(`${highlight}, WiringH2`);
    await saveButton(card).click();

    await waitForDbValue('profiles_recruiter', 'company_description', `user_id=eq.${userId}`, description);
    await waitForDbContains('profiles_recruiter', 'company_highlights', `user_id=eq.${userId}`, highlight);

    await coldReload(page, userId);
    await expect(page.getByText(description).first(), 'description rendered after reload').toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(highlight, { exact: true }).first(), 'highlight rendered after reload').toBeVisible({ timeout: 15_000 });

    await restPatch('profiles_recruiter', `user_id=eq.${userId}`, {
      company_description: orig.description,
      company_highlights: orig.highlights,
    });
  });

  test('recruiter: benefits and office locations persist and render', async ({ recruiterPage: page }) => {
    const userId = await userIdByEmail(TEST_USERS.recruiter.email);
    const orig = {
      benefits: await restSelect('profiles_recruiter', 'benefits', `user_id=eq.${userId}`),
      office_locations: await restSelect('profiles_recruiter', 'office_locations', `user_id=eq.${userId}`),
    };

    await openProfile(page, '/recruiter/profile', userId);

    const benefit = `WiringB${ts % 100000}`;
    const location = `WiringLocation${ts % 100000}`;

    const benefitsCard = await openShadcnCardEdit(page, /Benefits & perks/);
    await benefitsCard.locator('input[placeholder="Separate benefits with commas..."]').fill(`${benefit}, WiringB2`);
    await saveButton(benefitsCard).click();

    await waitForDbContains('profiles_recruiter', 'benefits', `user_id=eq.${userId}`, benefit);

    const locationsCard = await openShadcnCardEdit(page, /Office locations/);
    await locationsCard.locator('input[placeholder="Separate locations with commas..."]').fill(`${location}, WiringL2`);
    await saveButton(locationsCard).click();

    await waitForDbContains('profiles_recruiter', 'office_locations', `user_id=eq.${userId}`, location);

    await coldReload(page, userId);
    await expect(page.getByText(benefit, { exact: true }).first(), 'benefit rendered after reload').toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(location, { exact: true }).first(), 'location rendered after reload').toBeVisible({ timeout: 15_000 });

    await restPatch('profiles_recruiter', `user_id=eq.${userId}`, {
      benefits: orig.benefits,
      office_locations: orig.office_locations,
    });
  });
});
