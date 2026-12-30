export const TEMPLATES = ['referral_request', 'referral_status', 'referral_reminder'];
export const REMINDER_AFTER_MS = 3 * 86_400_000;
export const REMINDER_EVERY_MS = 7 * 86_400_000;
export const SENDER_LIMIT_PER_HOUR = 20;

const STATUS_COPY = {
  accepted: { word: 'accepted', line: 'They agreed to refer you. Watch your messages for next steps.' },
  declined: { word: 'declined', line: 'They can’t refer you for this role. You can ask someone else on DirectRefer.' },
  referral_submitted: { word: 'submitted', line: 'They submitted your referral. Apply on the company site if they asked you to, then mark it as applied.' },
};

export function emailStatus(status, pipelineStage) {
  if (status === 'accepted') return 'accepted';
  if (status === 'rejected' || status === 'declined') return 'declined';
  if (status === 'referral_submitted') return 'referral_submitted';
  if ((status === 'pending' || status === 'requested') && pipelineStage !== 'closed') return 'waiting';
  if (status === 'under_review') return 'waiting';
  return 'other';
}

export function decideEmail({ template, referral, callerId, now = Date.now() }) {
  const isPro = callerId === referral.professional_id;
  const isRequester = callerId === referral.requester_id;
  if (!isPro && !isRequester) return { ok: false, status: 403, reason: 'Not part of this referral' };
  const state = emailStatus(referral.status, referral.pipeline_stage);

  if (template === 'referral_status') {
    if (!isPro) return { ok: false, status: 403, reason: 'Only the professional can send a status update' };
    if (!STATUS_COPY[state]) return { ok: false, status: 409, reason: 'No status change to report' };
    return { ok: true, recipientId: referral.requester_id, kind: 'referral_update', dedupeKey: `status:${referral.id}:${state}`, state };
  }

  if (template === 'referral_request') {
    if (!isRequester) return { ok: false, status: 403, reason: 'Only the requester can announce a new request' };
    if (state !== 'waiting') return { ok: false, status: 409, reason: 'This request is no longer waiting' };
    return { ok: true, recipientId: referral.professional_id, kind: 'referral_update', dedupeKey: `request:${referral.id}`, state };
  }

  if (template === 'referral_reminder') {
    if (!isRequester) return { ok: false, status: 403, reason: 'Only the requester can send a reminder' };
    if (state !== 'waiting') return { ok: false, status: 409, reason: 'This request is no longer waiting' };
    if (now - new Date(referral.created_at).getTime() < REMINDER_AFTER_MS) return { ok: false, status: 409, reason: 'Too early for a reminder' };
    const week = Math.floor(now / REMINDER_EVERY_MS);
    return { ok: true, recipientId: referral.professional_id, kind: 'referral_reminder', dedupeKey: `reminder:${referral.id}:${week}`, state };
  }

  return { ok: false, status: 400, reason: 'Unknown template' };
}

export function optedOut(prefs, kind) {
  return prefs.some((p) => p.channel === 'email' && p.enabled === false && (p.type === 'all_email' || p.type === kind));
}

export function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function jobLinkParts(jobUrl) {
  if (typeof jobUrl !== 'string' || jobUrl.length > 2000 || /[\s<>"]/.test(jobUrl)) return null;
  try {
    const parsed = new URL(jobUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return { href: jobUrl, host: parsed.hostname.replace(/^www\./i, '') };
  } catch {
    return null;
  }
}

function jobRefText(jobRef) {
  return typeof jobRef === 'string' && /^[A-Za-z0-9][A-Za-z0-9 ._/#-]{0,39}$/.test(jobRef) ? jobRef : '';
}

function jobLinkHtml(link) {
  return 'Job posting: <a href="' + esc(link.href) + '" style="color:#3B5BFD;">' + esc(link.host) + '</a>';
}

export function layout(heading, paragraphs, cta, siteUrl, reason = 'You got this because of a referral request on DirectRefer.') {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#3f4654;">${p}</p>`).join('');
  return `<!DOCTYPE html><html><body style="margin:0;background:#f5f6f8;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;padding:32px;">
<p style="margin:0 0 24px;font-size:18px;font-weight:700;color:#1B202C;">DirectRefer</p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#1B202C;">${heading}</h1>
${body}
<p style="margin:24px 0;"><a href="${esc(cta.href)}" style="display:inline-block;padding:12px 24px;background:#3B5BFD;color:#ffffff;border-radius:10px;text-decoration:none;font-weight:600;font-size:15px;">${esc(cta.label)}</a></p>
<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" />
<p style="margin:0;font-size:12px;line-height:1.5;color:#8a93a3;">${esc(reason)} Turn these emails off in <a href="${esc(siteUrl)}/settings?tab=notifications" style="color:#3B5BFD;">Settings → Notifications</a>.</p>
</div></body></html>`;
}

export function renderEmail({ template, state, recipientName, otherName, jobTitle, jobUrl, jobRef, siteUrl }) {
  const link = jobLinkParts(jobUrl);
  const ref = jobRefText(jobRef);
  const role = jobTitle ? esc(jobTitle) : 'a role';
  if (template === 'referral_status') {
    const copy = STATUS_COPY[state];
    const subject = `Your referral request was ${copy.word}`;
    const html = layout(subject, [
      `Hi ${esc(recipientName) || 'there'},`,
      `${esc(otherName) || 'The professional'} ${copy.word} your request for <strong>${role}</strong>.`,
      esc(copy.line),
    ], { label: 'Track your request', href: `${siteUrl}/job-seeker/referrals` }, siteUrl);
    const text = `Hi ${recipientName || 'there'},\n\n${otherName || 'The professional'} ${copy.word} your request for ${jobTitle || 'a role'}.\n${copy.line}\n\nTrack your request: ${siteUrl}/job-seeker/referrals`;
    return { subject, html, text };
  }
  if (template === 'referral_request') {
    const who = otherName || 'A job seeker';
    const subject = `${who} asked you for a referral`;
    const html = layout('New referral request', [
      `Hi ${esc(recipientName) || 'there'},`,
      `${esc(who)} asked you for a referral for <strong>${role}</strong>.`,
      ...(link ? [jobLinkHtml(link)] : []),
      ...(ref ? ['Job ID: ' + esc(ref)] : []),
      'Accept or decline in a tap. Requests close after 14 days without a reply.',
    ], { label: 'Review the request', href: `${siteUrl}/professional/referrals` }, siteUrl);
    const text = `Hi ${recipientName || 'there'},\n\n${who} asked you for a referral for ${jobTitle || 'a role'}.${link ? `\nJob posting: ${link.href}` : ''}${ref ? `\nJob ID: ${ref}` : ''}\nAccept or decline in a tap. Requests close after 14 days without a reply.\n\nReview the request: ${siteUrl}/professional/referrals`;
    return { subject, html, text };
  }
  const subject = `${otherName || 'A job seeker'} is waiting on a referral reply`;
  const html = layout('A referral request is waiting', [
    `Hi ${esc(recipientName) || 'there'},`,
    `${esc(otherName) || 'A job seeker'} asked you for a referral for <strong>${role}</strong> a few days ago and hasn’t heard back.`,
      ...(link ? [jobLinkHtml(link)] : []),
      ...(ref ? ['Job ID: ' + esc(ref)] : []),
    'Accept or decline in a tap. Either answer helps them move on.',
  ], { label: 'Review the request', href: `${siteUrl}/professional/referrals` }, siteUrl);
  const text = `Hi ${recipientName || 'there'},\n\n${otherName || 'A job seeker'} asked you for a referral for ${jobTitle || 'a role'} and hasn't heard back.${link ? `\nJob posting: ${link.href}` : ''}${ref ? `\nJob ID: ${ref}` : ''}\n\nReview the request: ${siteUrl}/professional/referrals`;
  return { subject, html, text };
}
