import { supabase } from '@/lib/supabase'

export async function logAdminAction(action: string, targetId?: string, details?: Record<string, unknown>): Promise<boolean> {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return false
    const { error } = await supabase
      .from('admin_logs')
      .insert({
        admin_id: user.id,
        action,
        target_id: targetId || null,
        details: details ? JSON.parse(JSON.stringify(details)) : null,
      })
    return !error
  } catch {
    return false
  }
}

const _errorBuffer: { message: string; source: string; severity: string; page: string | null; stack?: string }[] = []
let _flushTimer: ReturnType<typeof setTimeout> | null = null

async function flushErrorBuffer() {
  if (_errorBuffer.length === 0) return
  const batch = _errorBuffer.splice(0, _errorBuffer.length)
  try {
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('error_logs').insert(
      batch.map((e) => ({
        user_id: user?.id ?? null,
        message: e.message,
        source: e.source,
        severity: e.severity,
        page: e.page,
        stack: e.stack ?? null,
        metadata: {},
      }))
    )
  } catch {
    // Silently fail — error logging should never break the app
  }
}

export function logClientError(
  message: string,
  source: string = 'client',
  severity: string = 'error',
  page?: string,
  stack?: string,
) {
  _errorBuffer.push({ message, source, severity, page: page ?? (typeof window !== 'undefined' ? window.location.pathname : null), stack })
  if (!_flushTimer) {
    _flushTimer = setTimeout(() => {
      _flushTimer = null
      flushErrorBuffer()
    }, 2000)
  }
}
