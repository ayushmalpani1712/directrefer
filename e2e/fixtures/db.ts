import { expect } from '@playwright/test';

/**
 * Service-role REST helpers for e2e tests: read/write a cell straight in
 * Supabase so a UI action can be proven to have reached the database.
 */

import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '..', '.env.test.local') });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
if (!SUPABASE_URL) throw new Error('Missing VITE_SUPABASE_URL. Add it to e2e/.env.test.local.');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const serviceHeaders = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  'Content-Type': 'application/json',
};

export async function restSelect(table: string, column: string, filter: string): Promise<unknown> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=${column}&${filter}`, {
    headers: serviceHeaders,
  });
  if (!res.ok) throw new Error(`${table} read failed: ${res.status}`);
  const rows = (await res.json()) as Record<string, unknown>[];
  return rows[0]?.[column] ?? null;
}

export async function restPatch(
  table: string,
  filter: string,
  body: Record<string, unknown>,
  method = 'PATCH'
) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${filter}`, {
    method,
    headers: { ...serviceHeaders, Prefer: 'return=minimal' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${table} ${method} failed: ${res.status}`);
}

export async function clearDraft(userId: string) {
  await restPatch('profile_drafts', `user_id=eq.${userId}`, {}, 'DELETE');
}

export async function userIdByEmail(email: string): Promise<string> {
  const id = (await restSelect('users', 'id', `email=eq.${email}`)) as string | null;
  expect(id, `${email} exists in public.users`).toBeTruthy();
  return id as string;
}

export async function waitForDbValue(table: string, column: string, filter: string, expected: string) {
  await expect
    .poll(async () => restSelect(table, column, filter), {
      timeout: 10_000,
      message: `${table}.${column} never became "${expected}"`,
    })
    .toBe(expected);
}

export async function waitForDbContains(table: string, column: string, filter: string, needle: string) {
  await expect
    .poll(async () => JSON.stringify(await restSelect(table, column, filter)), {
      timeout: 10_000,
      message: `${table}.${column} never contained "${needle}"`,
    })
    .toContain(needle);
}

export async function waitForDbMissing(table: string, column: string, filter: string, needle: string) {
  await expect
    .poll(async () => JSON.stringify(await restSelect(table, column, filter)), {
      timeout: 10_000,
      message: `${table}.${column} still contains "${needle}"`,
    })
    .not.toContain(needle);
}
