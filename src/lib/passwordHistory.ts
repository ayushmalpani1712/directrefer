import { supabase } from '@/lib/supabase'

// Server-side password history (database/50-wire-m8-features.sql).
// The table is deny-all for clients; both operations run in SECURITY DEFINER
// functions that hash with bcrypt (pgcrypto) and read auth.uid() only.

export async function checkPasswordReuse(
  newPassword: string
): Promise<{ isReused: boolean; error?: string }> {
  try {
    const { data, error } = await supabase.rpc('check_password_reuse', {
      p_password: newPassword,
    })
    if (error) return { isReused: false, error: error.message }
    return { isReused: Boolean(data) }
  } catch (err) {
    return {
      isReused: false,
      error: err instanceof Error ? err.message : 'Failed to check password history',
    }
  }
}

export async function recordPasswordHistory(
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.rpc('record_password_history', {
      p_password: newPassword,
    })
    if (error) return { success: false, error: error.message }
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to record password',
    }
  }
}
