import { handleCors, authenticate, getServiceClient, getUserClient } from './_lib.js';

const FOLDERS = [
  ['resumes', (id) => id],
  ['resumes', (id) => `chat/${id}`],
  ['avatars', (id) => id],
  ['id-cards', (id) => id],
  ['video-interviews', (id) => id],
];

async function emptyFolder(storage, bucket, prefix, depth = 0) {
  let removed = 0;
  for (let round = 0; round < 20; round++) {
    const { data, error } = await storage.from(bucket).list(prefix, { limit: 100 });
    if (error) return { removed, complete: false };
    if (!data?.length) return { removed, complete: true };
    let progressed = 0;
    if (depth < 4) {
      for (const folder of data.filter((f) => !f.id)) {
        progressed += (await emptyFolder(storage, bucket, `${prefix}/${folder.name}`, depth + 1)).removed;
      }
    }
    const paths = data.filter((f) => f.id).map((f) => `${prefix}/${f.name}`);
    if (paths.length) {
      const { error: removeError } = await storage.from(bucket).remove(paths);
      if (!removeError) progressed += paths.length;
    }
    removed += progressed;
    if (!progressed) return { removed, complete: false };
  }
  return { removed, complete: false };
}

async function removeFolder(storage, bucket, prefix) {
  let removed = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const result = await emptyFolder(storage, bucket, prefix);
      removed += result.removed;
      if (result.complete) return { removed, complete: true };
    } catch {
      continue;
    }
  }
  return { removed, complete: false };
}

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticate(req, { allowInactive: true });
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  const userId = auth.user.id;
  const token = req.headers.authorization.slice(7);

  const { error } = await getUserClient(token).rpc('delete_my_account');
  if (error) {
    console.error('delete_my_account failed');
    return res.status(500).json({ error: 'We could not delete your account. Contact support.' });
  }

  const service = getServiceClient();
  let filesRemoved = 0;
  const leftovers = [];
  for (const [bucket, prefix] of FOLDERS) {
    const result = await removeFolder(service.storage, bucket, prefix(userId));
    filesRemoved += result.removed;
    if (!result.complete) leftovers.push({ bucket, prefix: prefix(userId) });
  }

  if (leftovers.length) {
    console.error('File cleanup incomplete after account deletion:', leftovers.map((l) => `${l.bucket}/${l.prefix}`).join(', '));
    try {
      await service.from('error_logs').insert({
        severity: 'error',
        source: 'delete-account',
        message: 'File cleanup incomplete after account deletion',
        detail: { leftovers },
      });
    } catch {
      console.error('Could not record the incomplete file cleanup');
    }
  }

  return res.status(200).json({ success: true, filesRemoved, cleanupComplete: leftovers.length === 0 });
}
