import { authenticate, handleCors, checkRateLimit } from './_lib.js';

const SIGNED_URL_SECONDS = 600;
const ALLOWED_BUCKETS = new Set(['resumes', 'video-interviews', 'id-cards']);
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

async function hasReferralOrApplication(supabase, callerId, ownerId) {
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
  return !!applications?.length;
}

function messageFilePath(content) {
  let url = content;
  try {
    const parsed = JSON.parse(content);
    if (parsed && typeof parsed.url === 'string') url = parsed.url;
  } catch {
    url = content;
  }
  return parseStorageRef(url)?.path ?? null;
}

async function wasSentInCallersChat(supabase, callerId, path, ownerId) {
  const { data: messages } = await supabase
    .from('messages')
    .select('conversation_id, sender_id, content')
    .eq('kind', 'file')
    .ilike('content', `%${path.replace(/[%_\\]/g, '\\$&')}%`)
    .limit(50);
  const ids = [...new Set((messages || [])
    .filter((m) => (ownerId ? m.sender_id === ownerId : m.sender_id !== callerId))
    .filter((m) => messageFilePath(m.content) === path)
    .map((m) => m.conversation_id))];
  if (!ids.length) return false;
  const { data: convs } = await supabase
    .from('conversations')
    .select('id')
    .in('id', ids)
    .or(`user_a_id.eq.${callerId},user_b_id.eq.${callerId}`)
    .limit(1);
  return !!convs?.length;
}

export async function canReadFile(supabase, caller, { bucket, path }) {
  if (caller.role === 'admin') return true;
  const parts = path.split('/');

  if (bucket === 'id-cards') return parts.length >= 2 && parts[0] === caller.id;

  if (parts[0] === 'chat') {
    if (parts.length >= 3 && UUID.test(parts[1])) {
      if (parts[1] === caller.id) return true;
      return wasSentInCallersChat(supabase, caller.id, path, parts[1]);
    }
    return wasSentInCallersChat(supabase, caller.id, path, null);
  }

  if (parts.length >= 2 && UUID.test(parts[0])) {
    if (parts[0] === caller.id) return true;
    return hasReferralOrApplication(supabase, caller.id, parts[0]);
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
