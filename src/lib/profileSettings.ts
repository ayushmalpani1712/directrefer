import { supabase } from '@/lib/supabase'

export async function saveOpenToFreshers(userId: string, open: boolean): Promise<boolean> {
  try {
    const { data, error } = await supabase.from('profiles_professional').update({ open_to_freshers: open }).eq('user_id', userId).select('user_id')
    return !error && Array.isArray(data) && data.length > 0
  } catch {
    return false
  }
}

export async function fetchOpenToFreshers(userId: string): Promise<boolean | null> {
  try {
    const { data, error } = await supabase.from('profiles_professional').select('open_to_freshers').eq('user_id', userId).maybeSingle()
    if (error || !data) return null
    return (data as { open_to_freshers?: boolean }).open_to_freshers === true
  } catch {
    return null
  }
}

export async function saveShowOnFind(userId: string, show: boolean): Promise<boolean> {
  try {
    const { data, error } = await supabase.from('profiles_professional').update({ show_on_find: show }).eq('user_id', userId).select('user_id')
    return !error && Array.isArray(data) && data.length > 0
  } catch {
    return false
  }
}
