import { handleCors, authenticate, getServiceClient, getUserClient } from './_lib.js';

const FOLDERS = [
  ['resumes', (id) => id],
  ['resumes', (id) => `chat/${id}`],
  ['avatars', (id) => id],
  ['id-cards', (id) => id],
  ['video-interviews', (id) => id],
];

async function removeFolder(storage, bucket, prefix, depth = 0) {
  let removed = 0;
  for (let round = 0; round < 20; round++) {
    const { data, error } = await storage.from(bucket).list(prefix, { limit: 100 });
    if (error || !data?.length) break;
    let progressed = 0;
    if (depth < 4) {
      for (const folder of data.filter((f) => !f.id)) {
        progressed += await removeFolder(storage, bucket, `${prefix}/${folder.name}`, depth + 1);
      }
    }
    const paths = data.filter((f) => f.id).map((f) => `${prefix}/${f.name}`);
    if (paths.length) {
      const { error: removeError } = await storage.from(bucket).remove(paths);
      if (removeError) break;
      progressed += paths.length;
    }
    if (!progressed) break;
    removed += progressed;
  }
  return removed;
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

  const storage = getServiceClient().storage;
  let filesRemoved = 0;
  for (const [bucket, prefix] of FOLDERS) {
    try {
      filesRemoved += await removeFolder(storage, bucket, prefix(userId));
    } catch {
      console.error('File cleanup failed for bucket', bucket);
    }
  }

  return res.status(200).json({ success: true, filesRemoved });
}
