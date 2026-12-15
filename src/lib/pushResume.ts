const KEY = 'dr_push_resume'

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function rememberPushFor(userId: string, store: Store = localStorage): void {
  try { store.setItem(KEY, userId) } catch { return }
}

export function takePushResume(userId: string, permission: NotificationPermission, store: Store = localStorage): boolean {
  try {
    const saved = store.getItem(KEY)
    if (saved === null) return false
    store.removeItem(KEY)
    return saved === userId && permission === 'granted'
  } catch {
    return false
  }
}
