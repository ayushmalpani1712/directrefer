import { handleCors, authenticate, error, success, parseBody } from './_lib.js';
import { createEmailStore } from './_shared/emailStore.js';
import { ACCOUNT_TEMPLATES } from './_shared/accountEmail.js';
import { handleAccountEmail } from './_shared/accountEmailHandler.js';
import { TEMPLATES, SENDER_LIMIT_PER_HOUR, decideEmail, optedOut, renderEmail } from './_shared/referralEmail.js';
import { MESSAGE_TEMPLATE } from './_shared/messageEmail.js';
import { handleMessageEmail } from './_shared/messageEmailHandler.js';
import { START_TEMPLATE } from './_shared/startEmail.js';
import { cronAllowed, handleStartEmails } from './_shared/startEmailHandler.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function handler(req, res) {
  if (req.method === 'GET' && new URL(req.url, 'http://localhost').searchParams.get('job') === START_TEMPLATE) {
    if (!cronAllowed(req.headers.authorization, process.env.CRON_SECRET)) return error(res, 'Not allowed', 401);
    return handleStartEmails({ res, store: createEmailStore() });
  }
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
  if (ACCOUNT_TEMPLATES.includes(template)) return handleAccountEmail({ res, template, mode: body?.mode, profile: auth.profile });
  if (template === MESSAGE_TEMPLATE) return handleMessageEmail({ res, store: createEmailStore(), callerId, conversationId: body?.conversation_id });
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
  const testInbox = process.env.EMAIL_TEST_RECIPIENT || '';
  const dedupeKey = testInbox ? `test:${decision.dedupeKey}` : decision.dedupeKey;
  let recent;
  try {
    recent = await store.countRecentBySender(callerId, since);
  } catch {
    return error(res, 'Email log unavailable', 503);
  }
  if (recent >= SENDER_LIMIT_PER_HOUR) return error(res, 'Too many emails. Try again later.', 429);

  let claimId;
  try {
    claimId = await store.claimLog({ template, referral_id: referral.id, sender_id: callerId, recipient_id: decision.recipientId, dedupe_key: dedupeKey, status: 'pending' });
  } catch {
    return error(res, 'Email log unavailable', 503);
  }
  if (!claimId) return error(res, 'Already sent', 409);
  const settle = (patch) => store.settleLog(claimId, patch).catch(() => {});
  const fail = async (message, status) => {
    await settle({ status: 'failed' });
    return error(res, message, status);
  };

  try {
    const prefs = await store.getEmailPrefs(decision.recipientId);
    if (optedOut(prefs, decision.kind)) {
      await settle({ status: 'skipped_opt_out' });
      res.writeHead(204);
      return res.end();
    }

    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.FROM_EMAIL;
    if (!apiKey || !from) return fail('Email is not configured', 503);

    const [recipient, other] = await Promise.all([
      store.getUser(decision.recipientId),
      store.getUser(callerId),
    ]);
    if (!recipient?.email) return fail('Recipient has no email address', 422);

    const siteUrl = (process.env.SITE_URL || 'https://www.directrefer.in').replace(/\/$/, '');
    const { subject, html, text } = renderEmail({
      template,
      state: decision.state,
      recipientName: recipient.full_name?.split(' ')[0] ?? '',
      otherName: other?.full_name ?? '',
      jobTitle: referral.job_title ?? '',
      jobUrl: referral.job_url ?? '',
      jobRef: referral.job_ref ?? '',
      siteUrl,
    });
    const to = testInbox || recipient.email;

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      const reason = `${response.status} ${detail?.name ?? 'unknown_error'}: ${detail?.message ?? ''}`
        .replace(/[^\s@<>()]+@[^\s@<>()]+\.[A-Za-z]{2,}/g, '<email>').trim().slice(0, 300);
      console.error(`send-email: provider rejected ${template}: ${reason}`);
      return fail(`Email provider rejected the message: ${reason}`, 502);
    }
    const sent = await response.json().catch(() => ({}));
    await settle({ status: 'sent', provider_id: sent?.id ?? null });
    return success(res, { sent: true });
  } catch {
    return fail('Email could not be sent', 502);
  }
}
