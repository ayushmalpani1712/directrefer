import { layout, esc } from './referralEmail.js';

export const MESSAGE_TEMPLATE = 'new_message';
export const MESSAGE_KIND = 'new_message';
export const RECIPIENT_LIMIT_PER_DAY = 3;
export const LIVE_CHAT_WINDOW_MS = 10 * 60_000;

export function decideMessageEmail({ conversation, callerId, firstUnreadId, recipientWroteRecently, recentToRecipient }) {
  if (!conversation || conversation.deleted_at) return { ok: false, status: 404, reason: 'Conversation not found' };
  const { user_a_id: a, user_b_id: b } = conversation;
  if (callerId !== a && callerId !== b) return { ok: false, status: 403, reason: 'Not part of this conversation' };
  const recipientId = callerId === a ? b : a;
  if (!recipientId || recipientId === callerId) return { ok: false, status: 409, reason: 'Nobody to tell' };
  if (!firstUnreadId) return { ok: false, status: 409, reason: 'Nothing unread' };
  if (recipientWroteRecently) return { ok: false, status: 409, reason: 'They are already in the chat' };
  if (recentToRecipient >= RECIPIENT_LIMIT_PER_DAY) return { ok: false, status: 409, reason: 'Enough message emails for today' };
  return { ok: true, recipientId, kind: MESSAGE_KIND, dedupeKey: `message:${conversation.id}:${recipientId}:${firstUnreadId}` };
}

export function renderMessageEmail({ recipientName, otherName, conversationId, siteUrl }) {
  const who = otherName || 'Someone';
  const subject = `${who} sent you a message on DirectRefer`;
  const href = `${siteUrl}/messages?conversation=${encodeURIComponent(conversationId)}`;
  const html = layout('You have a new message', [
    `Hi ${esc(recipientName) || 'there'},`,
    `${esc(who)} sent you a message on DirectRefer and is waiting for your reply.`,
    'You get one email until you read it, not one for every message.',
  ], { label: 'Read the message', href }, siteUrl, 'You got this because someone messaged you on DirectRefer.');
  const text = `Hi ${recipientName || 'there'},\n\n${who} sent you a message on DirectRefer and is waiting for your reply.\n\nRead the message: ${href}\n\nTurn these emails off in Settings, Notifications: ${siteUrl}/settings?tab=notifications`;
  return { subject, html, text };
}
