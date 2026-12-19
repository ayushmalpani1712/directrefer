import { getServiceClient } from './db.js';

export function createEmailStore() {
  const db = getServiceClient();
  return {
    async getReferral(id) {
      const { data } = await db.from('referrals')
        .select('id, requester_id, professional_id, status, pipeline_stage, job_title, job_url, created_at')
        .eq('id', id).maybeSingle();
      return data ?? null;
    },
    async getUser(id) {
      const { data } = await db.from('users').select('id, email, full_name').eq('id', id).maybeSingle();
      return data ?? null;
    },
    async getEmailPrefs(userId) {
      const { data } = await db.from('notification_preferences')
        .select('type, channel, enabled').eq('user_id', userId).eq('channel', 'email');
      return data ?? [];
    },
    async countRecentBySender(senderId, sinceIso) {
      const { count, error } = await db.from('email_log')
        .select('id', { count: 'exact', head: true })
        .eq('sender_id', senderId).gte('created_at', sinceIso);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    async claimLog(row) {
      const { data, error } = await db.from('email_log').insert(row).select('id').single();
      if (error?.code === '23505') return null;
      if (error) throw new Error(error.message);
      return data?.id ?? null;
    },
    async settleLog(id, patch) {
      const { error } = await db.from('email_log').update(patch).eq('id', id);
      if (error) throw new Error(error.message);
    },
  };
}
