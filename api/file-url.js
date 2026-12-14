import { authenticate, handleCors, checkRateLimit } from './_lib.js';

const SIGNED_URL_SECONDS = 600;
const ALLOWED_BUCKETS = new Set(['resumes', 'video-interviews']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseStorageRef(input) {
  if (typeof input !== 'string' || input.length > 2048) return null;
  let bucket;
  let path;
  const match = input.match(/\/storage\/v\d+\/object\/(?:public\/|sign\/|authenticated\/)?([^/?#]+)\/([^?#]+)/);
  if (match) {
    bucket = match[1];
    path = match[2];
  } else {
    const plain = input.match(/^([a-z0-9-]+)\/(.+)$/i);
    if (!plain) return null;
    bucket = plain[1];
    path = plain[2];
  }
  try {
    path = decodeURIComponent(path);
  } catch {
    return null;
  }
  if (!ALLOWED_BUCKETS.has(bucket) || path.includes('..') || path.startsWith('/')) return null;
  return { bucket, path };
}

async function shareConversation(supabase, a, b) {
  const { data } = await supabase
    .from('conversations')
    .select('id')
    .or(`and(user_a_id.eq.${a},user_b_id.eq.${b}),and(user_a_id.eq.${b},user_b_id.eq.${a})`)
    .is('deleted_at', null)
    .limit(1);
  return !!data?.length;
}

async function canReadOwnersFile(supabase, callerId, ownerId) {
  if (callerId === ownerId) return true;

  const { data: referral } = await supabase
    .from('referrals')
    .select('id')
    .eq('requester_id', ownerId)
    .eq('professional_id', callerId)
    .is('deleted_at', null)
    .limit(1);
  if (referral?.length) return true;

  const { data: applications } = await supabase
    .from('applications')
    .select('id, jobs!inner(recruiter_id)')
    .eq('candidate_id', ownerId)
    .eq('jobs.recruiter_id', callerId)
    .is('deleted_at', null)
    .limit(1);
  if (applications?.length) return true;

  return shareConversation(supabase, callerId, ownerId);
}

async function canReadLegacyChatFile(supabase, callerId, path) {
  const { data: messages } = await supabase
    .from('messages')
    .select('conversation_id')
    .eq('kind', 'file')
    .ilike('content', `%${path.replace(/[%_\\]/g, '\\$&')}%`)
    .limit(20);
  const ids = [...new Set((messages || []).map((m) => m.conversation_id))];
  if (!ids.length) return false;
  const { data: convs } = await supabase
    .from('conversations')
    .select('id')
    .in('id', ids)
    .or(`user_a_id.eq.${callerId},user_b_id.eq.${callerId}`)
    .limit(1);
  return !!convs?.length;
}

export async function canReadFile(supabase, caller, { path }) {
  if (caller.role === 'admin') return true;
  const parts = path.split('/');

  if (parts[0] === 'chat') {
    if (parts.length >= 3 && UUID.test(parts[1])) {
      return canReadOwnersFile(supabase, caller.id, parts[1]);
    }
    return canReadLegacyChatFile(supabase, caller.id, path);
  }

  if (parts.length >= 2 && UUID.test(parts[0])) {
    return canReadOwnersFile(supabase, caller.id, parts[0]);
  }
  return false;
}

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticate(req);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  const { profile, supabase } = auth;

  const { allowed, retryAfterMs } = checkRateLimit(`file-url:${profile.id}`, 60, 600);
  if (!allowed) return res.status(429).json({ error: 'Too many requests', retryAfterMs });

  const ref = parseStorageRef(req.body?.url);
  if (!ref) return res.status(400).json({ error: 'Unrecognised file link' });

  if (!(await canReadFile(supabase, profile, ref))) {
    return res.status(403).json({ error: 'You do not have access to this file' });
  }

  const { data, error } = await supabase.storage.from(ref.bucket).createSignedUrl(ref.path, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) {
    return res.status(404).json({ error: 'File not found' });
  }
  return res.status(200).json({ url: data.signedUrl, expiresIn: SIGNED_URL_SECONDS });
}
