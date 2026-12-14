import { supabase } from '@/lib/supabase'

export type PushSupport = 'ready' | 'unsupported' | 'install-first' | 'blocked' | 'not-configured'

export interface PushEnv {
  hasSW: boolean
  hasPush: boolean
  hasNotification: boolean
  permission: NotificationPermission
  key: string
  ios: boolean
  standalone: boolean
}

export function pushSupport(env: PushEnv): PushSupport {
  if (env.ios && !env.standalone) return 'install-first'
  if (!env.hasSW || !env.hasPush || !env.hasNotification) return 'unsupported'
  if (!env.key) return 'not-configured'
  if (env.permission === 'denied') return 'blocked'
  return 'ready'
}

export function readPushEnv(): PushEnv {
  const nav = navigator as Navigator & { standalone?: boolean }
  return {
    hasSW: 'serviceWorker' in navigator,
    hasPush: 'PushManager' in window,
    hasNotification: 'Notification' in window,
    permission: 'Notification' in window ? Notification.permission : 'denied',
    key: (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) ?? '',
    ios: /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    standalone: window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true,
  }
}

export function urlBase64ToUint8Array(value: string): Uint8Array {
  const padded = value + '='.repeat((4 - (value.length % 4)) % 4)
  const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

export function subscriptionRow(json: PushSubscriptionJSON, userId: string): { user_id: string; endpoint: string; p256dh: string; auth: string } | null {
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return null
  return { user_id: userId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth }
}

export async function currentPushSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator)) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

export type EnableResult = 'enabled' | 'denied' | 'failed' | 'not-saved'

export async function enablePush(userId: string): Promise<EnableResult> {
  const env = readPushEnv()
  if (pushSupport(env) !== 'ready') return 'failed'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return 'denied'
  try {
    const reg = await navigator.serviceWorker.ready
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(env.key) as BufferSource,
    }))
    const row = subscriptionRow(sub.toJSON(), userId)
    if (!row) return 'failed'
    const { error } = await supabase.from('push_subscriptions').upsert(row, { onConflict: 'endpoint' })
    if (error) {
      await sub.unsubscribe()
      return 'not-saved'
    }
    return 'enabled'
  } catch {
    return 'failed'
  }
}

export async function disablePush(): Promise<boolean> {
  const sub = await currentPushSubscription()
  if (!sub) return true
  const { error } = await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
  const ok = await sub.unsubscribe().catch(() => false)
  return !error && ok !== false
}
