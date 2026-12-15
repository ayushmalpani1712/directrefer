import { timingSafeEqual } from 'node:crypto';

const BODY_MAX = 180;

export function buildPushPayload(record) {
  const body = String(record.description ?? '');
  return {
    title: String(record.title || 'DirectRefer'),
    body: body.length > BODY_MAX ? `${body.slice(0, BODY_MAX - 1)}…` : body,
    url: '/notifications',
    tag: String(record.id ?? 'directrefer'),
  };
}

export function notificationFromBody(body) {
  if (!body || body.type !== 'INSERT' || body.table !== 'notifications') return null;
  const record = body.record;
  if (!record || typeof record.user_id !== 'string' || !record.user_id) return null;
  return record;
}

export async function deliverPush(subs, payload, send) {
  const message = JSON.stringify(payload);
  let sent = 0;
  let failed = 0;
  const expired = [];
  await Promise.all(subs.map(async (sub) => {
    try {
      await send({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, message);
      sent += 1;
    } catch (err) {
      if (err && (err.statusCode === 404 || err.statusCode === 410)) expired.push(sub.id);
      else failed += 1;
    }
  }));
  return { sent, failed, expired };
}

export function secretMatches(header, secret) {
  if (!secret || typeof header !== 'string' || !header.startsWith('Bearer ')) return false;
  const given = Buffer.from(header.slice(7));
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
