import { getServiceClient } from './db.js';

export function createEmailStore() {
  const db = getServiceClient();
  return {
    async getReferral(id) {
      const { data } = await db.from('referrals')
        .select('id, requester_id, professional_id, status, pipeline_stage, job_title, created_at')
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
    async hasLog(dedupeKey) {
      const { data, error } = await db.from('email_log').select('id').eq('dedupe_key', dedupeKey).in('status', ['sent', 'skipped_opt_out']).limit(1);
      if (error) throw new Error(error.message);
      return Array.isArray(data) && data.length > 0;
    },
    async insertLog(row) {
      const { error } = await db.from('email_log').insert(row);
      if (error) throw new Error(error.message);
    },
  };
}
