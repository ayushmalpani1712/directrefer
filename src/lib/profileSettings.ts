import { supabase } from '@/lib/supabase'

export async function saveBannerTheme(userId: string, theme: string | null): Promise<boolean> {
  try {
    const { error } = await supabase.from('users').update({ banner_theme: theme }).eq('id', userId)
    return !error
  } catch {
    return false
  }
}

export async function saveShowOnFind(userId: string, show: boolean): Promise<boolean> {
  try {
    const { error } = await supabase.from('profiles_professional').update({ show_on_find: show }).eq('user_id', userId)
    return !error
  } catch {
    return false
  }
}
