import webpush from 'web-push';
import { getServiceClient, error, success, parseBody } from './_lib.js';
import { buildPushPayload, deliverPush, notificationFromBody, secretMatches } from './_shared/push.js';

let configured = false;

function configure() {
  const publicKey = process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return false;
  if (!configured) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'https://www.directrefer.in', publicKey, privateKey);
    configured = true;
  }
  return true;
}

export default async function handler(req, res) {
  const url = new URL(req.url || '/', 'http://localhost');
  if (!url.pathname.endsWith('/send') && url.searchParams.get('route') !== 'send') return error(res, 'Not found', 404);
  if (req.method !== 'POST') return error(res, 'Method not allowed', 405);
  if (!secretMatches(req.headers.authorization, process.env.PUSH_WEBHOOK_SECRET)) return error(res, 'Unauthorized', 401);
  if (!configure()) return error(res, 'Push is not configured', 503);

  let body;
  try {
    body = req.body && typeof req.body === 'object' ? req.body : await parseBody(req);
  } catch {
    return error(res, 'Invalid JSON body', 400);
  }
  const record = notificationFromBody(body);
  if (!record) return success(res, { skipped: true });

  const supabase = getServiceClient();
  const { data: subs, error: dbError } = await supabase
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', record.user_id);
  if (dbError) return error(res, 'Could not read subscriptions', 500);
  if (!subs || subs.length === 0) return success(res, { sent: 0, failed: 0, removed: 0 });

  const result = await deliverPush(subs, buildPushPayload(record), (sub, message) =>
    webpush.sendNotification(sub, message, { TTL: 60 * 60 * 24, urgency: 'normal' }));
  if (result.expired.length) await supabase.from('push_subscriptions').delete().in('id', result.expired);
  return success(res, { sent: result.sent, failed: result.failed, removed: result.expired.length });
}
