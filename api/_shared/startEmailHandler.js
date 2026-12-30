import { timingSafeEqual } from 'node:crypto';
import { error, success } from './response.js';
import { optedOut } from './referralEmail.js';
import { isTestEmail } from './accountEmail.js';
import { START_AFTER_DAYS, START_BATCH, START_KIND, START_TEMPLATE, START_UNTIL_DAYS, renderStartEmail, startDedupeKey, startStep } from './startEmail.js';

const DAY = 86_400_000;

export function cronAllowed(header, secret) {
  if (!secret || typeof header !== 'string') return false;
  const given = Buffer.from(header);
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

export async function handleStartEmails({ res, store, now = Date.now(), wait = (ms) => new Promise((done) => setTimeout(done, ms)) }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.FROM_EMAIL;
  if (!apiKey || !from) return error(res, 'Email is not configured', 503);
  const testInbox = process.env.EMAIL_TEST_RECIPIENT || '';
  const siteUrl = (process.env.SITE_URL || 'https://www.directrefer.in').replace(/\/$/, '');
  const tally = { checked: 0, sent: 0, skipped: 0, optedOut: 0, failed: 0 };

  let members, facts, open, claimed;
  try {
    members = (await store.listNewMembers(new Date(now - START_UNTIL_DAYS * DAY).toISOString(), new Date(now - START_AFTER_DAYS * DAY).toISOString()))
      .filter((u) => !u.is_demo && u.status === 'active' && u.role !== 'admin' && u.email && !isTestEmail(u.email));
    const ids = members.map((u) => u.id);
    [facts, open, claimed] = await Promise.all([
      store.memberFacts(ids),
      store.openReferrers(new Date(now - 14 * DAY).toISOString()),
      store.claimedKeys(ids.map((id) => `${testInbox ? 'test:' : ''}${startDedupeKey(id)}`)),
    ]);
  } catch {
    return error(res, 'Could not read members', 503);
  }

  for (const user of members) {
    tally.checked += 1;
    if (tally.sent >= START_BATCH) break;
    const key = `${testInbox ? 'test:' : ''}${startDedupeKey(user.id)}`;
    const step = claimed.has(key) ? null : startStep({ asked: facts.asked.has(user.id), refers: facts.refers.has(user.id), hasResume: facts.resume.has(user.id), referrersOpen: open.count });
    if (!step) { tally.skipped += 1; continue; }
    let claimId;
    try {
      claimId = await store.claimLog({ template: START_TEMPLATE, referral_id: null, sender_id: null, recipient_id: user.id, dedupe_key: key, status: 'pending' });
    } catch {
      return error(res, 'Email log unavailable', 503);
    }
    if (!claimId) { tally.skipped += 1; continue; }
    const settle = (patch) => store.settleLog(claimId, patch).catch(() => {});
    try {
      if (optedOut(await store.getEmailPrefs(user.id), START_KIND)) {
        await settle({ status: 'skipped_opt_out' });
        tally.optedOut += 1;
        continue;
      }
      const mail = renderStartEmail({ step, recipientName: user.full_name?.split(' ')[0] ?? '', referrersOpen: open.count, companies: open.companies, siteUrl });
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [testInbox || user.email], ...mail }),
      });
      if (!response.ok) {
        console.error(`send-email: provider rejected ${START_TEMPLATE}: ${response.status}`);
        await settle({ status: 'failed' });
        tally.failed += 1;
      } else {
        const sent = await response.json().catch(() => ({}));
        await settle({ status: 'sent', provider_id: sent?.id ?? null });
        tally.sent += 1;
      }
      await wait(600);
    } catch {
      await settle({ status: 'failed' });
      tally.failed += 1;
    }
  }
  return success(res, tally);
}
