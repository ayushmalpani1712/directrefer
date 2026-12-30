import { layout, esc } from './referralEmail.js';

export const WAITING_TEMPLATE = 'request_waiting';
export const WAITING_KIND = 'referral_update';
export const AWAY_AFTER_DAYS = 14;
export const MOVE_AFTER_DAYS = 5;

const DAY = 86_400_000;

function filled(value) {
  return typeof value === 'string' && value.trim() !== '';
}

export function stuckReason(request, referrer, now = Date.now()) {
  if (request.status !== 'pending') return null;
  if (!referrer || !filled(referrer.company_name) || !filled(referrer.job_title)) return 'incomplete';
  const seen = referrer.last_login_at ? new Date(referrer.last_login_at).getTime() : NaN;
  if (!Number.isNaN(seen) && now - seen > AWAY_AFTER_DAYS * DAY) return 'away';
  const sent = new Date(request.created_at).getTime();
  if (!Number.isNaN(sent) && now - sent >= MOVE_AFTER_DAYS * DAY) return 'slow';
  return null;
}

export function stuckByAsker(requests, referrers, now = Date.now()) {
  const byId = new Map(referrers.map((r) => [r.user_id, r]));
  const out = new Map();
  for (const request of requests) {
    if (!stuckReason(request, byId.get(request.professional_id), now)) continue;
    const list = out.get(request.requester_id) ?? [];
    list.push(request);
    out.set(request.requester_id, list);
  }
  return out;
}

export function waitingDedupeKey(askerId, now = Date.now()) {
  return `waiting:${askerId}:${Math.floor(now / (7 * DAY))}`;
}

export function renderWaitingEmail({ recipientName, count, jobTitle, siteUrl }) {
  const one = count === 1;
  const subject = one ? 'Your referral request is still waiting' : `${count} of your referral requests are still waiting`;
  const href = `${siteUrl}/app/referrals`;
  const what = one ? `Your request for <strong>${jobTitle ? esc(jobTitle) : 'a role'}</strong> has` : `<strong>${count}</strong> of your requests have`;
  const html = layout(one ? 'Your request is still waiting' : 'Your requests are still waiting', [
    `Hi ${esc(recipientName) || 'there'},`,
    `${what} had no reply. The ${one ? 'person' : 'people'} you asked ${one ? 'has' : 'have'} not been active on DirectRefer lately.`,
    'You can now move a request to someone who is active. Your job details are copied over, so it takes a few seconds.',
  ], { label: one ? 'Move my request' : 'Move my requests', href }, siteUrl, 'You got this because you sent a referral request on DirectRefer.');
  const text = `Hi ${recipientName || 'there'},\n\n${one ? `Your request for ${jobTitle || 'a role'} has` : `${count} of your requests have`} had no reply. The ${one ? 'person' : 'people'} you asked ${one ? 'has' : 'have'} not been active on DirectRefer lately.\n\nYou can now move a request to someone who is active. Your job details are copied over.\n\n${href}\n\nTurn these emails off in Settings, Notifications: ${siteUrl}/settings?tab=notifications`;
  return { subject, html, text };
}
