import { handleCors, authenticate, error, success, parseBody } from './_lib.js';
import { createEmailStore } from './lib/emailStore.js';
import { TEMPLATES, SENDER_LIMIT_PER_HOUR, decideEmail, optedOut, renderEmail } from './lib/referralEmail.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (req.method !== 'POST') return error(res, 'Method not allowed', 405);

  const auth = await authenticate(req);
  if (auth.error) return error(res, auth.error, auth.status);
  const callerId = auth.user.id;

  let body;
  try {
    body = req.body && typeof req.body === 'object' ? req.body : await parseBody(req);
  } catch {
    return error(res, 'Invalid JSON body', 400);
  }
  const template = body?.template;
  const referralId = body?.referral_id;
  if (!TEMPLATES.includes(template) || typeof referralId !== 'string' || !UUID.test(referralId)) {
    return error(res, 'Unknown template or referral', 400);
  }

  const store = createEmailStore();
  const referral = await store.getReferral(referralId);
  if (!referral) return error(res, 'Referral not found', 404);

  const decision = decideEmail({ template, referral, callerId });
  if (!decision.ok) return error(res, decision.reason, decision.status);

  const since = new Date(Date.now() - 3_600_000).toISOString();
  let recent;
  let already;
  try {
    recent = await store.countRecentBySender(callerId, since);
    already = await store.hasLog(decision.dedupeKey);
  } catch {
    return error(res, 'Email log unavailable', 503);
  }
  if (recent >= SENDER_LIMIT_PER_HOUR) return error(res, 'Too many emails. Try again later.', 429);
  if (already) return error(res, 'Already sent', 409);

  const log = (row) => store.insertLog(row).catch(() => {});
  const logBase = { template, referral_id: referral.id, sender_id: callerId, recipient_id: decision.recipientId, dedupe_key: decision.dedupeKey };

  const prefs = await store.getEmailPrefs(decision.recipientId);
  if (optedOut(prefs, decision.kind)) {
    await log({ ...logBase, status: 'skipped_opt_out' });
    res.writeHead(204);
    return res.end();
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.FROM_EMAIL;
  if (!apiKey || !from) return error(res, 'Email is not configured', 503);

  const [recipient, other] = await Promise.all([
    store.getUser(decision.recipientId),
    store.getUser(callerId),
  ]);
  if (!recipient?.email) return error(res, 'Recipient has no email address', 422);

  const siteUrl = (process.env.SITE_URL || 'https://www.directrefer.in').replace(/\/$/, '');
  const { subject, html, text } = renderEmail({
    template,
    state: decision.state,
    recipientName: recipient.full_name?.split(' ')[0] ?? '',
    otherName: other?.full_name ?? '',
    jobTitle: referral.job_title ?? '',
    siteUrl,
  });
  const to = process.env.EMAIL_TEST_RECIPIENT || recipient.email;

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
  });
  if (!response.ok) {
    await log({ ...logBase, status: 'failed' });
    return error(res, 'Email provider rejected the message', 502);
  }
  const sent = await response.json().catch(() => ({}));
  await log({ ...logBase, status: 'sent', provider_id: sent?.id ?? null });
  return success(res, { sent: true });
}
