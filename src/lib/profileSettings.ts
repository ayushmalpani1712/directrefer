import { supabase } from '@/lib/supabase'

export async function saveShowOnFind(userId: string, show: boolean): Promise<boolean> {
  try {
    const { data, error } = await supabase.from('profiles_professional').update({ show_on_find: show }).eq('user_id', userId).select('user_id')
    return !error && Array.isArray(data) && data.length > 0
  } catch {
    return false
  }
}
