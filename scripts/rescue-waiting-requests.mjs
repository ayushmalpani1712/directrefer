import { readFileSync, existsSync } from 'node:fs';

for (const file of ['.env', '.env.local']) {
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const at = line.indexOf('=');
    if (at < 1 || line.trimStart().startsWith('#')) continue;
    const key = line.slice(0, at).trim();
    const value = line.slice(at + 1).trim().replace(/^["']|["']$/g, '');
    if (value) process.env[key] = value;
  }
}

const send = process.argv.includes('--send');
const { getServiceClient } = await import('../api/_shared/db.js');
const { optedOut } = await import('../api/_shared/referralEmail.js');
const { WAITING_KIND, WAITING_TEMPLATE, renderWaitingEmail, stuckByAsker, waitingDedupeKey } = await import('../api/_shared/waitingEmail.js');

const db = getServiceClient();
const need = (res) => { if (res.error) throw new Error(res.error.message); return res.data ?? []; };
const requests = need(await db.from('referrals').select('id, requester_id, professional_id, job_title, status, created_at').eq('status', 'pending').is('deleted_at', null));
const referrerIds = [...new Set(requests.map((r) => r.professional_id))];
const profiles = referrerIds.length ? need(await db.from('profiles_professional').select('user_id, company_name, job_title').in('user_id', referrerIds)) : [];
const logins = referrerIds.length ? need(await db.from('users').select('id, last_login_at').in('id', referrerIds)) : [];
const seen = new Map(logins.map((u) => [u.id, u.last_login_at]));
const referrers = referrerIds.map((id) => ({ user_id: id, ...(profiles.find((p) => p.user_id === id) ?? {}), last_login_at: seen.get(id) ?? null }));

const stuck = stuckByAsker(requests, referrers);
const siteUrl = (process.env.SITE_URL || 'https://www.directrefer.in').replace(/\/$/, '');
const testInbox = process.env.EMAIL_TEST_RECIPIENT || '';
const from = /@/.test(process.env.FROM_EMAIL || '') ? process.env.FROM_EMAIL : 'DirectRefer <noreply@directrefer.in>';
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const tally = { askers: stuck.size, requests: [...stuck.values()].reduce((n, l) => n + l.length, 0), sent: 0, optedOut: 0, already: 0, noEmail: 0, failed: 0 };

for (const [askerId, list] of stuck) {
  const user = need(await db.from('users').select('id, email, full_name, deleted_at').eq('id', askerId))[0];
  if (!user?.email || user.deleted_at) { tally.noEmail += 1; continue; }
  const prefs = need(await db.from('notification_preferences').select('type, channel, enabled').eq('user_id', askerId).eq('channel', 'email'));
  if (optedOut(prefs, WAITING_KIND)) { tally.optedOut += 1; continue; }
  const key = `${testInbox ? 'test:' : ''}${waitingDedupeKey(askerId)}`;
  if (!send) {
    const { count } = await db.from('email_log').select('id', { count: 'exact', head: true }).eq('dedupe_key', key).in('status', ['pending', 'sent']);
    if (count) tally.already += 1; else tally.sent += 1;
    continue;
  }
  const claim = await db.from('email_log').insert({ template: WAITING_TEMPLATE, referral_id: null, sender_id: null, recipient_id: askerId, dedupe_key: key, status: 'pending' }).select('id').single();
  if (claim.error?.code === '23505') { tally.already += 1; continue; }
  if (claim.error) throw new Error(claim.error.message);
  const mail = renderWaitingEmail({ recipientName: user.full_name?.split(' ')[0] ?? '', count: list.length, jobTitle: list[0].job_title ?? '', siteUrl });
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [testInbox || user.email], ...mail }),
  });
  const body = await res.json().catch(() => ({}));
  await db.from('email_log').update(res.ok ? { status: 'sent', provider_id: body?.id ?? null } : { status: 'failed' }).eq('id', claim.data.id);
  if (res.ok) tally.sent += 1; else { tally.failed += 1; console.error('refused', res.status, body?.name ?? ''); }
  await pause(700);
}

console.log(send ? 'SENT' : 'DRY RUN (nothing sent, nothing saved). Add --send to send.');
console.log(JSON.stringify(send ? tally : { ...tally, wouldSend: tally.sent, sent: 0 }));
