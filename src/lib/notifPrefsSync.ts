import { supabase } from '@/lib/supabase'
import { setLocalNotifPref } from '@/lib/notifPrefs'

export async function syncNotifPrefs(userId: string): Promise<void> {
  try {
    const { data, error } = await supabase.from('notification_preferences').select('type, channel, enabled').eq('user_id', userId)
    if (error || !Array.isArray(data)) return
    for (const row of data as Array<{ type: string; channel: string; enabled: boolean }>) {
      if (row.channel !== 'in_app' || typeof row.enabled !== 'boolean') continue
      if (row.type === 'referral_update') setLocalNotifPref('referral_updates', row.enabled)
      if (row.type === 'message') setLocalNotifPref('new_messages', row.enabled)
    }
  } catch {
    return
  }
}
