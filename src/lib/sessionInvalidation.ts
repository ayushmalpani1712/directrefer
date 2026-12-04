import { supabase } from '@/lib/supabase'

// Server-side session invalidation (database/50-wire-m8-features.sql).
// session_invalidations is deny-all for clients; everything runs in SECURITY
// DEFINER functions. Semantics match the original dead library: a session is
// invalid when a non-expired invalidation exists at/after the last login, or
// last_login_at is NULL. Admin guard (users.role = 'admin') is enforced
// inside invalidate_user_session / invalidate_all_sessions.
// Note: users.last_login_at is one shared column per user, so this is a
// client-checked soft revocation — see the LIMITATION note in the SQL file.

export interface SessionInvalidation {
  id: string
  user_id: string
  reason: string
  invalidated_at: string
}

export async function checkSessionInvalidation(): Promise<{
  isInvalidated: boolean
  error?: string
}> {
  try {
    const { data, error } = await supabase.rpc('check_session_invalidated')
    if (error) return { isInvalidated: false, error: error.message }
    return { isInvalidated: Boolean(data) }
  } catch (err) {
    return {
      isInvalidated: false,
      error: err instanceof Error ? err.message : 'Failed to check session invalidation',
    }
  }
}

export async function invalidateUserSession(
  userId: string,
  reason: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.rpc('invalidate_user_session', {
      p_user_id: userId,
      p_reason: reason,
    })
    if (error) return { success: false, error: error.message }
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to invalidate session',
    }
  }
}

export async function invalidateAllSessions(
  reason: string
): Promise<{ success: boolean; error?: string; count?: number }> {
  try {
    const { data, error } = await supabase.rpc('invalidate_all_sessions', {
      p_reason: reason,
    })
    if (error) return { success: false, error: error.message }
    return { success: true, count: typeof data === 'number' ? data : 0 }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to invalidate sessions',
    }
  }
}
