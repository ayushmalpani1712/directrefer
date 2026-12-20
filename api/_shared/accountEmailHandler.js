import { error, success } from './response.js';
import { createEmailStore } from './emailStore.js';
import { SENDER_LIMIT_PER_HOUR } from './referralEmail.js';
import { WELCOME_SETTING, WINBACK_MODES, firstName, optedOutOfAccountEmail, renderAccountEmail, runWinback, welcomeDecision } from './accountEmail.js';

function mailer() {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.FROM_EMAIL;
  if (!apiKey || !from) return null;
  const testInbox = process.env.EMAIL_TEST_RECIPIENT || '';
  return async ({ to, subject, html, text }) => {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [testInbox || to], subject, html, text }),
      });
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        console.error(`send-email: provider rejected account email: ${response.status} ${detail?.name ?? 'unknown_error'}`);
        return { ok: false };
      }
      const sent = await response.json().catch(() => ({}));
      return { ok: true, id: sent?.id ?? null };
    } catch {
      return { ok: false };
    }
  };
}

function noContent(res) {
  res.writeHead(204);
  return res.end();
}

export async function handleAccountEmail({ res, template, mode, profile }) {
  const store = createEmailStore();
  const siteUrl = (process.env.SITE_URL || 'https://www.directrefer.in').replace(/\/$/, '');

  if (template === 'professional_winback') {
    if (profile.role !== 'admin') return error(res, 'Admins only', 403);
    if (!WINBACK_MODES.includes(mode)) return error(res, 'Unknown mode', 400);
    const sendMail = mailer();
    if (mode !== 'preview' && !sendMail) return error(res, 'Email is not configured', 503);
    try {
      return success(res, await runWinback({ mode, store, sendMail, admin: profile, siteUrl }));
    } catch {
      return error(res, 'Could not prepare the email', 503);
    }
  }

  let enabled;
  try {
    enabled = await store.getSetting(WELCOME_SETTING);
  } catch {
    return error(res, 'Settings unavailable', 503);
  }
  const decision = welcomeDecision({ enabled, user: profile });
  if (!decision.ok) return decision.status === 204 ? noContent(res) : error(res, decision.reason, decision.status);

  const sendMail = mailer();
  if (!sendMail) return error(res, 'Email is not configured', 503);

  let claimId;
  try {
    const recent = await store.countRecentBySender(profile.id, new Date(Date.now() - 3_600_000).toISOString());
    if (recent >= SENDER_LIMIT_PER_HOUR) return error(res, 'Too many emails. Try again later.', 429);
    claimId = await store.claimLog({ template, sender_id: profile.id, recipient_id: profile.id, dedupe_key: decision.dedupeKey, status: 'pending' });
  } catch {
    return error(res, 'Email log unavailable', 503);
  }
  if (!claimId) return error(res, 'Already sent', 409);

  try {
    const prefs = await store.getEmailPrefs(profile.id);
    if (optedOutOfAccountEmail(prefs)) {
      await store.settleLog(claimId, { status: 'skipped_opt_out' });
      return noContent(res);
    }
    const mail = renderAccountEmail({ template, name: firstName(profile.full_name), siteUrl });
    const out = await sendMail({ to: profile.email, subject: mail.subject, html: mail.html, text: mail.text });
    await store.settleLog(claimId, out.ok ? { status: 'sent', provider_id: out.id ?? null } : { status: 'failed' });
    return out.ok ? success(res, { sent: true }) : error(res, 'Email provider rejected the message', 502);
  } catch {
    await store.settleLog(claimId, { status: 'failed' }).catch(() => {});
    return error(res, 'Email could not be sent', 502);
  }
}
