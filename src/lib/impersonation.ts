import { logAdminAction } from '@/lib/log'

const IMPERSONATION_KEY = 'dr_impersonation'
const IMPERSONATION_USER_KEY = 'dr_impersonation_user'

export interface ImpersonationState {
  adminId: string
  targetUserId: string
  targetUserName: string
  targetUserEmail: string
  startedAt: string
}

export function isImpersonating(): boolean {
  try {
    const stored = localStorage.getItem(IMPERSONATION_KEY)
    return stored === 'true'
  } catch {
    return false
  }
}

export function getImpersonationState(): ImpersonationState | null {
  try {
    const stored = localStorage.getItem(IMPERSONATION_USER_KEY)
    if (!stored) return null
    return JSON.parse(stored) as ImpersonationState
  } catch {
    return null
  }
}

export async function stopImpersonation(): Promise<void> {
  const state = getImpersonationState()
  if (state) {
    await logAdminAction('stopped_impersonation', state.targetUserId, {
      durationMs: Date.now() - new Date(state.startedAt).getTime(),
    }).catch(() => {})
  }

  try {
    localStorage.removeItem(IMPERSONATION_KEY)
    localStorage.removeItem(IMPERSONATION_USER_KEY)
  } catch {
    /* ignore */
  }
}
