export const ACCOUNT_TEMPLATES = ['professional_welcome', 'professional_winback'];
export const WINBACK_MODES = ['preview', 'test', 'send'];
export const WELCOME_WINDOW_MS = 14 * 86_400_000;
export const WINBACK_MIN_AGE_MS = 7 * 86_400_000;
export const WELCOME_SETTING = 'pro_welcome_email_enabled';

const TEST_EMAIL = /(e2e|@example\.|mailinator|\.test$)/i;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function isTestEmail(email) {
  return !email || TEST_EMAIL.test(String(email));
}

export function firstName(fullName) {
  return String(fullName ?? '').trim().split(/\s+/)[0] ?? '';
}

export function profileListed(profile) {
  return Boolean(String(profile?.company_name ?? '').trim() && String(profile?.job_title ?? '').trim());
}

export function optedOutOfAccountEmail(prefs) {
  return prefs.some((p) => p.enabled === false && (p.type === 'all_email' || p.type === 'product_announcement'));
}

export function stoppedAllEmail(prefs) {
  return prefs.some((p) => p.enabled === false && p.type === 'all_email');
}

export function welcomeDecision({ enabled, user, now = Date.now() }) {
  if (user?.role !== 'professional') return { ok: false, status: 403, reason: 'Only professionals get this email' };
  if (user.is_demo || isTestEmail(user.email)) return { ok: false, status: 204, reason: 'Test account' };
  const age = now - new Date(user.created_at).getTime();
  if (!Number.isFinite(age) || age > WELCOME_WINDOW_MS) return { ok: false, status: 409, reason: 'Account is not new' };
  if (enabled !== true) return { ok: false, status: 204, reason: 'Welcome email is switched off' };
  return { ok: true, recipientId: user.id, dedupeKey: `welcome:${user.id}` };
}

export function winbackEligible({ user, profile, now = Date.now() }) {
  if (!user || user.role === 'admin') return false;
  if (user.role !== 'professional' && !profile) return false;
  if (user.deleted_at || user.is_demo || user.status !== 'active' || isTestEmail(user.email)) return false;
  if (profile?.deleted_at || profileListed(profile)) return false;
  const joined = new Date(user.created_at).getTime();
  if (!Number.isFinite(joined)) return false;
  const touched = new Date(profile?.updated_at ?? NaN).getTime();
  const last = Number.isFinite(touched) ? Math.max(joined, touched) : joined;
  return now - last >= WINBACK_MIN_AGE_MS;
}

export function winbackKey(userId) {
  return `winback:${userId}`;
}

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const ONCE = 'This is a one-time email about your DirectRefer account. We will not send it again.';

function layout(heading, paragraphs, cta, siteUrl, once = false) {
  const foot = once
    ? esc(ONCE)
    : `You got this because you have a professional account on DirectRefer. Turn these emails off in <a href="${esc(siteUrl)}/settings?tab=notifications" style="color:#4258B8;">Settings, Notifications</a>.`;
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#3f4654;">${esc(p)}</p>`).join('');
  return `<!DOCTYPE html><html><body style="margin:0;background:#f5f6f8;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;padding:32px;">
<p style="margin:0 0 24px;font-size:18px;font-weight:700;color:#1B202C;">DirectRefer</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#1B202C;">${esc(heading)}</h1>
${body}
<p style="margin:24px 0;"><a href="${esc(cta.href)}" style="display:inline-block;padding:12px 24px;background:#4258B8;color:#ffffff;border-radius:10px;text-decoration:none;font-weight:600;font-size:15px;">${esc(cta.label)}</a></p>
<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" />
<p style="margin:0;font-size:12px;line-height:1.5;color:#8a93a3;">${foot}</p>
</div></body></html>`;
}

function plain(greeting, paragraphs, cta, siteUrl, once = false) {
  if (once) return `${greeting}\n\n${paragraphs.join('\n\n')}\n\n${cta.label}: ${cta.href}\n\n${ONCE}`;
  return `${greeting}\n\n${paragraphs.join('\n\n')}\n\n${cta.label}: ${cta.href}\n\nYou got this because you have a professional account on DirectRefer. Turn these emails off in Settings, Notifications: ${siteUrl}/settings?tab=notifications`;
}

function joinedLabel(createdAt) {
  const d = new Date(createdAt ?? NaN);
  if (Number.isNaN(d.getTime())) return '';
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function people(n) {
  return n === 1 ? '1 job seeker has' : `${n} job seekers have`;
}

export function renderAccountEmail({ template, name, asked = 0, waiting = 0, createdAt, siteUrl }) {
  const greeting = `Hi ${name || 'there'},`;
  if (template === 'professional_welcome') {
    const cta = { label: 'Complete my profile', href: `${siteUrl}/professional/profile?utm_source=email&utm_campaign=welcome` };
    const subject = 'Welcome to DirectRefer';
    const paragraphs = [
      'Thanks for joining DirectRefer as a professional.',
      'Job seekers decide who to ask from your company and job title. Add both so they know who they are asking.',
      'The quickest way is Import from resume on your profile page. Upload your resume or LinkedIn PDF, check what it found, and save.',
      'You decide who to refer. Each request can be accepted or declined, and you set how many you take in a month.',
    ];
    return { subject, html: layout(subject, [greeting, ...paragraphs], cta, siteUrl), text: plain(greeting, paragraphs, cta, siteUrl) };
  }
  const cta = { label: 'Finish my profile', href: `${siteUrl}/app/profile?section=work&utm_source=email&utm_campaign=winback` };
  const joined = joinedLabel(createdAt);
  const subject = asked > 0
    ? `${asked === 1 ? '1 job seeker' : `${asked} job seekers`} asked you for a referral on DirectRefer`
    : 'Two details and your DirectRefer referrer profile is ready';
  const paragraphs = [];
  if (asked > 0) {
    const tail = waiting > 0 ? ` ${waiting === 1 ? '1 request is' : `${waiting} requests are`} still waiting for your reply.` : '';
    paragraphs.push(`${joined ? `You joined DirectRefer in ${joined}. Since then ` : 'Since you joined DirectRefer, '}${people(asked)} asked you for a referral.${tail}`);
  } else {
    paragraphs.push('Thank you for offering to refer people on DirectRefer.');
  }
  paragraphs.push('Your referrer profile is still missing your company and job title. Until both are there it stays hidden from the list, so new people cannot find you or ask you. Nothing has been deleted.');
  paragraphs.push('The quick way is Smart fill. Open your profile, press Import from resume or LinkedIn, check what it found, and save.');
  paragraphs.push('If now is not a good time, you do not need to do anything. Your profile stays hidden until you finish it.');
  const heading = asked > 0 ? 'People asked you for a referral' : 'You are two details away';
  return { subject, html: layout(heading, [greeting, ...paragraphs], cta, siteUrl, true), text: plain(greeting, paragraphs, cta, siteUrl, true) };
}

export async function runWinback({ mode, store, sendMail, admin, siteUrl, now = Date.now() }) {
  const candidates = (await store.listProfessionals()).filter((c) => winbackEligible({ user: c.user, profile: c.profile, now }));
  const done = await store.claimedKeys(candidates.map((c) => winbackKey(c.user.id)));
  const pending = candidates.filter((c) => !done.has(winbackKey(c.user.id)));
  const render = (c) => renderAccountEmail({ template: 'professional_winback', name: firstName(c.user.full_name), asked: c.asked, waiting: c.waiting, createdAt: c.user.created_at, siteUrl });
  const sampleOf = pending[0] ?? null;
  const sample = sampleOf
    ? render(sampleOf)
    : renderAccountEmail({ template: 'professional_winback', name: firstName(admin.full_name), createdAt: null, siteUrl });

  if (mode === 'preview') {
    return {
      eligible: pending.length,
      already_sent: candidates.length - pending.length,
      recipients: pending.map((c) => ({ name: firstName(c.user.full_name), asked: c.asked, waiting: c.waiting })),
      sample: { subject: sample.subject, text: sample.text },
    };
  }

  if (mode === 'test') {
    if (!admin.email) return { sent: 0, failed: 1 };
    const out = await sendMail({ to: admin.email, subject: `[Test] ${sample.subject}`, html: sample.html, text: sample.text });
    return out.ok ? { sent: 1, failed: 0 } : { sent: 0, failed: 1 };
  }

  const result = { sent: 0, skipped: 0, failed: 0 };
  for (const c of pending) {
    let claimId = null;
    try {
      claimId = await store.claimLog({ template: 'professional_winback', sender_id: admin.id, recipient_id: c.user.id, dedupe_key: winbackKey(c.user.id), status: 'pending' });
    } catch {
      result.failed += 1;
      continue;
    }
    if (!claimId) {
      result.skipped += 1;
      continue;
    }
    try {
      const prefs = await store.getEmailPrefs(c.user.id);
      if (stoppedAllEmail(prefs)) {
        await store.settleLog(claimId, { status: 'skipped_opt_out' });
        result.skipped += 1;
        continue;
      }
      const mail = render(c);
      const out = await sendMail({ to: c.user.email, subject: mail.subject, html: mail.html, text: mail.text });
      await store.settleLog(claimId, out.ok ? { status: 'sent', provider_id: out.id ?? null } : { status: 'failed' });
      if (out.ok) result.sent += 1;
      else result.failed += 1;
    } catch {
      await store.settleLog(claimId, { status: 'failed' }).catch(() => {});
      result.failed += 1;
    }
  }
  return result;
}
