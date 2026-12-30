import { getServiceClient } from './db.js';

export function createEmailStore() {
  const db = getServiceClient();
  return {
    async getReferral(id) {
      const { data } = await db.from('referrals')
        .select('id, requester_id, professional_id, status, pipeline_stage, job_title, job_url, job_ref, created_at')
        .eq('id', id).maybeSingle();
      return data ?? null;
    },
    async getConversation(id) {
      const { data } = await db.from('conversations').select('id, user_a_id, user_b_id, deleted_at').eq('id', id).maybeSingle();
      return data ?? null;
    },
    async firstUnreadFrom(conversationId, senderId) {
      const { data, error } = await db.from('messages').select('id')
        .eq('conversation_id', conversationId).eq('sender_id', senderId).eq('is_read', false)
        .order('created_at', { ascending: true }).limit(1);
      if (error) throw new Error(error.message);
      return data?.[0]?.id ?? null;
    },
    async wroteSince(conversationId, senderId, sinceIso) {
      const { count, error } = await db.from('messages').select('id', { count: 'exact', head: true })
        .eq('conversation_id', conversationId).eq('sender_id', senderId).gte('created_at', sinceIso);
      if (error) throw new Error(error.message);
      return (count ?? 0) > 0;
    },
    async countRecentToRecipient(recipientId, template, sinceIso) {
      const { count, error } = await db.from('email_log').select('id', { count: 'exact', head: true })
        .eq('recipient_id', recipientId).eq('template', template).eq('status', 'sent').gte('created_at', sinceIso);
      if (error) throw new Error(error.message);
      return count ?? 0;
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
    async getSetting(key) {
      const { data } = await db.from('platform_settings').select('value').eq('key', key).maybeSingle();
      return data?.value ?? null;
    },
    async claimedKeys(keys) {
      if (keys.length === 0) return new Set();
      const { data, error } = await db.from('email_log').select('dedupe_key')
        .in('dedupe_key', keys).in('status', ['pending', 'sent', 'skipped_opt_out']);
      if (error) throw new Error(error.message);
      return new Set((data ?? []).map((r) => r.dedupe_key));
    },
    async listProfessionals() {
      const { data: users, error } = await db.from('users')
        .select('id, email, full_name, role, status, is_demo, deleted_at, created_at')
        .eq('role', 'professional').is('deleted_at', null).limit(1000);
      if (error) throw new Error(error.message);
      const ids = (users ?? []).map((u) => u.id);
      if (ids.length === 0) return [];
      const [{ data: profiles, error: pErr }, { data: refs, error: rErr }] = await Promise.all([
        db.from('profiles_professional').select('user_id, company_name, job_title').in('user_id', ids),
        db.from('referrals').select('professional_id, status').in('professional_id', ids),
      ]);
      if (pErr || rErr) throw new Error((pErr ?? rErr).message);
      const byUser = new Map((profiles ?? []).map((p) => [p.user_id, p]));
      return users.map((user) => {
        const mine = (refs ?? []).filter((r) => r.professional_id === user.id);
        return {
          user,
          profile: byUser.get(user.id) ?? null,
          asked: mine.length,
          waiting: mine.filter((r) => r.status === 'pending' || r.status === 'requested').length,
        };
      });
    },
    async settleLog(id, patch) {
      const { error } = await db.from('email_log').update(patch).eq('id', id);
      if (error) throw new Error(error.message);
    },
  };
}
