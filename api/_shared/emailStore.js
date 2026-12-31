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
    async listNewMembers(sinceIso, untilIso) {
      const { data, error } = await db.from('users')
        .select('id, email, full_name, role, status, is_demo')
        .is('deleted_at', null).gte('created_at', sinceIso).lte('created_at', untilIso)
        .order('created_at', { ascending: true }).limit(500);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    async memberFacts(ids) {
      const empty = { asked: new Set(), refers: new Set(), resume: new Set() };
      if (ids.length === 0) return empty;
      const [asked, refers, resume] = await Promise.all([
        db.from('referrals').select('requester_id').in('requester_id', ids),
        db.from('profiles_professional').select('user_id').in('user_id', ids).eq('open_for_referrals', true),
        db.from('profiles_job_seeker').select('user_id').in('user_id', ids).not('resume_url', 'is', null),
      ]);
      const failed = asked.error ?? refers.error ?? resume.error;
      if (failed) throw new Error(failed.message);
      return {
        asked: new Set((asked.data ?? []).map((r) => r.requester_id)),
        refers: new Set((refers.data ?? []).map((r) => r.user_id)),
        resume: new Set((resume.data ?? []).map((r) => r.user_id)),
      };
    },
    async openReferrers(activeSinceIso) {
      const { data, error } = await db.from('profiles_professional')
        .select('user_id, company_name, job_title, hide_company, users!inner(last_login_at, deleted_at)')
        .eq('open_for_referrals', true).eq('show_on_find', true).is('deleted_at', null);
      if (error) throw new Error(error.message);
      const live = (data ?? []).filter((p) => String(p.company_name ?? '').trim() && String(p.job_title ?? '').trim()
        && !p.users?.deleted_at && p.users?.last_login_at && p.users.last_login_at >= activeSinceIso);
      return { count: live.length, companies: live.filter((p) => !p.hide_company).map((p) => p.company_name.trim()) };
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
      const fields = 'id, email, full_name, role, status, is_demo, deleted_at, created_at';
      const [{ data: profiles, error: pErr }, { data: byRole, error: uErr }] = await Promise.all([
        db.from('profiles_professional').select('user_id, company_name, job_title, updated_at, deleted_at').limit(1000),
        db.from('users').select(fields).eq('role', 'professional').is('deleted_at', null).limit(1000),
      ]);
      if (pErr || uErr) throw new Error((pErr ?? uErr).message);
      const known = new Set((byRole ?? []).map((u) => u.id));
      const extraIds = (profiles ?? []).map((p) => p.user_id).filter((id) => !known.has(id));
      let extra = [];
      if (extraIds.length > 0) {
        const { data, error } = await db.from('users').select(fields).in('id', extraIds).is('deleted_at', null);
        if (error) throw new Error(error.message);
        extra = data ?? [];
      }
      const users = [...(byRole ?? []), ...extra];
      const ids = users.map((u) => u.id);
      if (ids.length === 0) return [];
      const { data: refs, error: rErr } = await db.from('referrals').select('professional_id, status').in('professional_id', ids);
      if (rErr) throw new Error(rErr.message);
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
