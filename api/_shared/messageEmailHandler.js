import { error, success } from './response.js';
import { SENDER_LIMIT_PER_HOUR, optedOut } from './referralEmail.js';
import { LIVE_CHAT_WINDOW_MS, MESSAGE_TEMPLATE, decideMessageEmail, renderMessageEmail } from './messageEmail.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function handleMessageEmail({ res, store, callerId, conversationId, now = Date.now() }) {
  if (typeof conversationId !== 'string' || !UUID.test(conversationId)) return error(res, 'Unknown conversation', 400);

  const conversation = await store.getConversation(conversationId);
  const mine = conversation && (conversation.user_a_id === callerId || conversation.user_b_id === callerId);
  const recipientGuess = mine ? (conversation.user_a_id === callerId ? conversation.user_b_id : conversation.user_a_id) : null;

  let facts;
  try {
    facts = mine
      ? await Promise.all([
          store.firstUnreadFrom(conversationId, callerId),
          store.wroteSince(conversationId, recipientGuess, new Date(now - LIVE_CHAT_WINDOW_MS).toISOString()),
          store.countRecentToRecipient(recipientGuess, MESSAGE_TEMPLATE, new Date(now - 86_400_000).toISOString()),
          store.countRecentBySender(callerId, new Date(now - 3_600_000).toISOString()),
        ])
      : [null, false, 0, 0];
  } catch {
    return error(res, 'Email log unavailable', 503);
  }
  const [firstUnreadId, recipientWroteRecently, recentToRecipient, recentBySender] = facts;

  const decision = decideMessageEmail({ conversation, callerId, firstUnreadId, recipientWroteRecently, recentToRecipient });
  if (!decision.ok) return error(res, decision.reason, decision.status);
  if (recentBySender >= SENDER_LIMIT_PER_HOUR) return error(res, 'Too many emails. Try again later.', 429);

  const testInbox = process.env.EMAIL_TEST_RECIPIENT || '';
  const dedupeKey = testInbox ? `test:${decision.dedupeKey}` : decision.dedupeKey;
  let claimId;
  try {
    claimId = await store.claimLog({ template: MESSAGE_TEMPLATE, referral_id: null, sender_id: callerId, recipient_id: decision.recipientId, dedupe_key: dedupeKey, status: 'pending' });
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

    const [recipient, other] = await Promise.all([store.getUser(decision.recipientId), store.getUser(callerId)]);
    if (!recipient?.email) return fail('Recipient has no email address', 422);

    const siteUrl = (process.env.SITE_URL || 'https://www.directrefer.in').replace(/\/$/, '');
    const { subject, html, text } = renderMessageEmail({
      recipientName: recipient.full_name?.split(' ')[0] ?? '',
      otherName: other?.full_name ?? '',
      conversationId,
      siteUrl,
    });
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [testInbox || recipient.email], subject, html, text }),
    });
    if (!response.ok) {
      console.error(`send-email: provider rejected ${MESSAGE_TEMPLATE}: ${response.status}`);
      return fail('Email provider rejected the message', 502);
    }
    const sent = await response.json().catch(() => ({}));
    await settle({ status: 'sent', provider_id: sent?.id ?? null });
    return success(res, { sent: true });
  } catch {
    return fail('Email could not be sent', 502);
  }
}
