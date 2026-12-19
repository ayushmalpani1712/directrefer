import { createHash } from 'node:crypto';

export function hashKey(key) {
  return createHash('sha256').update(String(key)).digest('hex');
}

export async function durableLimit(client, bucket, key, max, windowMs) {
  try {
    const keyHash = hashKey(key);
    const since = new Date(Date.now() - windowMs).toISOString();
    const { data: row, error: insertError } = await client
      .from('api_rate_events')
      .insert({ bucket, key_hash: keyHash })
      .select('id')
      .single();
    if (insertError || !row) return { allowed: null };
    const { count, error } = await client
      .from('api_rate_events')
      .select('id', { count: 'exact', head: true })
      .eq('bucket', bucket)
      .eq('key_hash', keyHash)
      .gte('created_at', since);
    if (error || typeof count !== 'number') return { allowed: null };
    if (count > max) {
      await client.from('api_rate_events').delete().eq('id', row.id);
      return { allowed: false };
    }
    if (Math.random() < 0.02) {
      await client.from('api_rate_events').delete().lt('created_at', new Date(Date.now() - 86_400_000).toISOString());
    }
    return { allowed: true };
  } catch {
    return { allowed: null };
  }
}
