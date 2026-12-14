import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';
import type { Page } from '@playwright/test';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '..', '.env.test.local') });

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}. Add it to e2e/.env.test.local (see e2e/README section in README.md).`);
  return value;
}

const SUPABASE_URL = requireEnv('VITE_SUPABASE_URL');
const AUTH_STORAGE_KEY = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export interface TestUser {
  email: string;
  password: string;
  role: 'student' | 'professional' | 'recruiter';
  fullName: string;
}

const TEST_USERS: Record<string, TestUser> = {
  student: {
    email: process.env.E2E_STUDENT_EMAIL || 'e2e-student@directrefer.test',
    password: requireEnv('E2E_STUDENT_PASSWORD'),
    role: 'student',
    fullName: 'E2E Test Student',
  },
  professional: {
    email: process.env.E2E_PROFESSIONAL_EMAIL || 'e2e-professional@directrefer.test',
    password: requireEnv('E2E_PROFESSIONAL_PASSWORD'),
    role: 'professional',
    fullName: 'E2E Test Professional',
  },
  recruiter: {
    email: process.env.E2E_RECRUITER_EMAIL || 'e2e-recruiter@directrefer.test',
    password: requireEnv('E2E_RECRUITER_PASSWORD'),
    role: 'recruiter',
    fullName: 'E2E Test Recruiter',
  },
};

const ROLE_TABLE_MAP = {
  student: 'profiles_job_seeker',
  professional: 'profiles_professional',
  recruiter: 'profiles_recruiter',
} as const;

const LIVE_PROJECT_REF = 'ecdqnysmosxmojhvxbdu';

export function assertNotLive(): void {
  const ref = new URL(SUPABASE_URL).hostname.split('.')[0];
  if (ref === LIVE_PROJECT_REF && process.env.E2E_ALLOW_LIVE !== '1') {
    throw new Error('E2E tests write data. Point e2e/.env.test.local at the staging project, or set E2E_ALLOW_LIVE=1 to override.');
  }
}

/**
 * Create a test user, or update an existing one in place (never deletes), and upsert their profile row.
 */
export async function ensureTestUser(user: TestUser): Promise<string | null> {
  if (!SUPABASE_SERVICE_KEY) {
    console.warn('[auth-setup] SUPABASE_SERVICE_ROLE_KEY not set — skipping user creation.');
    return null;
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

  const attrs = {
    password: user.password,
    email_confirm: true,
    user_metadata: {
      full_name: user.fullName,
      role: user.role === 'student' ? 'job_seeker' : user.role,
    },
  };

  let found: { id: string } | undefined;
  for (let page = 1; !found; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    found = data.users.find((u) => u.email === user.email);
    if (data.users.length < 1000) break;
  }

  let userId: string;
  if (found) {
    const { error } = await admin.auth.admin.updateUserById(found.id, attrs);
    if (error) {
      console.error(`[auth-setup] Failed to update ${user.email}:`, error.message);
      return null;
    }
    userId = found.id;
    console.log(`[auth-setup] Updated ${user.email} (${user.role}) id=${userId}`);
  } else {
    const { data: created, error: createErr } = await admin.auth.admin.createUser({ email: user.email, ...attrs });
    if (createErr || !created?.user) {
      console.error(`[auth-setup] Failed to create ${user.email}:`, createErr?.message);
      return null;
    }
    userId = created.user.id;
    console.log(`[auth-setup] Created ${user.email} (${user.role}) id=${userId}`);
  }

  // Upsert into users table (syncAuthState does this, but we do it early)
  await admin.from('users').upsert({
    id: userId,
    email: user.email,
    full_name: user.fullName,
    role: user.role === 'student' ? 'job_seeker' : user.role,
    email_verified: true,
    verified: true,
    last_login_at: new Date().toISOString(),
  }, { onConflict: 'id' });

  // Create role-specific profile row
  const table = ROLE_TABLE_MAP[user.role];
  const profileData: Record<string, unknown> = { user_id: userId };

  // Provide required columns for non-student profiles
  if (user.role === 'professional') {
    profileData.company_name = 'E2E Test Corp';
    profileData.job_title = 'Software Engineer';
    profileData.open_for_referrals = true;
  } else if (user.role === 'recruiter') {
    profileData.company_name = 'E2E Recruiting Inc';
    profileData.job_title = 'Technical Recruiter';
  } else {
    // student — set open_to_work default
    profileData.is_open_to_work = false;
  }

  const { error: profileErr } = await admin.from(table).upsert(
    profileData,
    { onConflict: 'user_id' }
  );

  if (profileErr) {
    console.warn(`[auth-setup] Profile row for ${user.email} (${table}):`, profileErr.message);
  } else {
    console.log(`[auth-setup] Profile row created in ${table}`);
  }

  return userId;
}

/**
 * Seed all test users.
 */
export async function seedTestUsers(): Promise<void> {
  for (const u of Object.values(TEST_USERS)) {
    await ensureTestUser(u);
  }
}

/**
 * Sign in via Supabase REST API, inject session, and navigate to the role's profile page.
 */
export async function signInViaAPI(
  page: Page,
  user: TestUser,
): Promise<void> {
  // Navigate to the app root first (needs to be on the domain for localStorage)
  await page.goto('/');
  await page.waitForLoadState('domcontentloaded');

  // Sign in via REST API and inject session + skip onboarding
  const result = await page.evaluate(
    async ({ supabaseUrl, anonKey, email, password, storageKey }) => {
      const resp = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: anonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        return { error: data.error_description || data.msg || 'Sign-in failed' };
      }
      const session = {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_in: data.expires_in,
        expires_at: data.expires_at,
        token_type: data.token_type || 'bearer',
        user: data.user,
      };
      localStorage.setItem(storageKey, JSON.stringify(session));
      localStorage.setItem('onboarding_dismissed', 'true');
      return { error: null, userId: data.user?.id };
    },
    { supabaseUrl: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY, email: user.email, password: user.password, storageKey: AUTH_STORAGE_KEY }
  );

  if (result.error) throw new Error(`Sign-in failed for ${user.email}: ${result.error}`);
  console.log(`[auth] Signed in ${user.email} (id=${result.userId})`);

  // Navigate directly to the profile page — the session is already in localStorage
  const profileRoute = getProfileRoute(user.role);
  await page.goto(profileRoute, { waitUntil: 'domcontentloaded', timeout: 30_000 });

  // Wait for the app to finish initializing
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(1000);
}

/**
 * Sign in via UI (slower, for UI-level tests).
 */
export async function signInViaUI(page: Page, user: TestUser): Promise<void> {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');

  await page.fill('input[type="email"]', user.email);
  await page.fill('input[type="password"]', user.password);
  await page.click('button[type="submit"]');

  // Wait for navigation away from /login
  await page.waitForURL((url) => !url.pathname.includes('/login'), {
    timeout: 15_000,
  });
}

/**
 * Get the expected profile route for a role.
 */
export function getProfileRoute(role: TestUser['role']): string {
  const routes = {
    student: '/job-seeker/profile',
    professional: '/professional/profile',
    recruiter: '/recruiter/profile',
  };
  return routes[role];
}

/**
 * Get the expected dashboard route for a role.
 */
export function getDashboardRoute(role: TestUser['role']): string {
  const routes = {
    student: '/job-seeker/dashboard',
    professional: '/professional/dashboard',
    recruiter: '/recruiter/dashboard',
  };
  return routes[role];
}

export { TEST_USERS };
