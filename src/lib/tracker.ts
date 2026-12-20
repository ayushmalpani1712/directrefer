import { hasCookieConsent } from '@/lib/cookie-consent'
import { getReferrerSource, getStoredUTMParams } from '@/lib/analytics'
import { supabase } from '@/lib/supabase'

export type SiteEventKind = 'view' | 'leave' | 'rage_click' | 'error' | 'not_found'
export type Device = 'phone' | 'tablet' | 'desktop'

export interface Click {
  t: number
  x: number
  y: number
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
const VISIT_KEY = 'dr_visit_id'
const MAX_SECONDS = 1800
const MAX_ERRORS = 5

export function normalizePath(path: string): string {
  const clean = path.split('?')[0].split('#')[0].replace(UUID, ':id')
  return (clean || '/').slice(0, 120)
}

export function deviceFor(width: number): Device {
  if (width < 640) return 'phone'
  if (width < 1024) return 'tablet'
  return 'desktop'
}

export function isRageClick(clicks: Click[]): boolean {
  if (clicks.length < 3) return false
  const [a, b, c] = clicks.slice(-3)
  if (c.t - a.t > 800) return false
  return [b, c].every((p) => Math.abs(p.x - a.x) <= 30 && Math.abs(p.y - a.y) <= 30)
}

export function clickLabel(target: Element): string {
  const control = target.closest('button, a, [role="button"], [role="tab"], [role="switch"], input, select, textarea, label')
  if (!control) return target.tagName.toLowerCase()
  const tag = control.tagName.toLowerCase()
  if (tag === 'a') return `link: ${normalizePath(control.getAttribute('href') || '')}`
  if (tag === 'input' || tag === 'select' || tag === 'textarea') {
    return `${tag}: ${(control.getAttribute('name') || control.getAttribute('type') || '').slice(0, 40)}`.trim()
  }
  if (tag === 'label') return 'label'
  const text = (control.getAttribute('aria-label') || control.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)
  return `button: ${text}`
}

export function shouldTrack({ webdriver, dev, path }: { webdriver: boolean; dev: boolean; path: string }): boolean {
  if (webdriver || dev) return false
  return !path.startsWith('/admin')
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

let memoryVisit: string | null = null
let token: string | null = null
let ready: Promise<void> | null = null
let disabled = false
let currentPath: string | null = null
let pageStart: number | null = null
let sourceSent = false
let errorCount = 0
let lastRage = 0
let clicks: Click[] = []

function visitId(): string {
  if (memoryVisit) return memoryVisit
  const consent = hasCookieConsent()
  try {
    if (consent) memoryVisit = sessionStorage.getItem(VISIT_KEY)
  } catch {
    memoryVisit = null
  }
  if (!memoryVisit) memoryVisit = crypto.randomUUID()
  try {
    if (consent) sessionStorage.setItem(VISIT_KEY, memoryVisit)
  } catch {
    return memoryVisit
  }
  return memoryVisit
}

function allowed(path: string): boolean {
  if (disabled || !url || !anonKey || typeof window === 'undefined') return false
  return shouldTrack({ webdriver: navigator.webdriver === true, dev: import.meta.env.DEV, path })
}

function source(): string | null {
  if (sourceSent) return null
  sourceSent = true
  return (getStoredUTMParams().source || getReferrerSource() || 'direct').slice(0, 60)
}

async function send(kind: SiteEventKind, path: string, extra: { seconds?: number; detail?: string } = {}): Promise<void> {
  if (!allowed(path)) return
  const body = JSON.stringify({
    p_visit: visitId(),
    p_kind: kind,
    p_path: normalizePath(path),
    p_device: deviceFor(window.innerWidth),
    p_source: kind === 'view' ? source() : null,
    p_seconds: extra.seconds ?? null,
    p_detail: extra.detail ? extra.detail.replace(/\S+@\S+/g, '[email]').slice(0, 120) : null,
  })
  try {
    if (ready) await ready
    const res = await fetch(`${url}/rest/v1/rpc/track_site_event`, {
      method: 'POST',
      keepalive: true,
      headers: { apikey: anonKey!, Authorization: `Bearer ${token ?? anonKey}`, 'Content-Type': 'application/json' },
      body,
    })
    if (res.status === 404) disabled = true
  } catch {
    return
  }
}

function flushLeave(): void {
  if (!currentPath || pageStart === null) return
  const seconds = Math.min(Math.round((Date.now() - pageStart) / 1000), MAX_SECONDS)
  pageStart = null
  if (seconds >= 1) void send('leave', currentPath, { seconds })
}

export function trackView(path: string): void {
  flushLeave()
  currentPath = path
  pageStart = Date.now()
  void send('view', path)
}

export function trackNotFound(path: string): void {
  void send('not_found', path)
}

export function initTracker(): void {
  if (ready || typeof window === 'undefined') return
  ready = supabase.auth.getSession().then(({ data }) => {
    token = data.session?.access_token ?? null
  }).catch(() => undefined)
  supabase.auth.onAuthStateChange((_event, session) => {
    token = session?.access_token ?? null
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushLeave()
    else if (currentPath) pageStart = Date.now()
  })
  window.addEventListener('pagehide', flushLeave)
  document.addEventListener('click', (e) => {
    const now = Date.now()
    clicks = [...clicks.slice(-2), { t: now, x: e.clientX, y: e.clientY }]
    if (now - lastRage < 5000 || !isRageClick(clicks) || !(e.target instanceof Element)) return
    lastRage = now
    clicks = []
    void send('rage_click', window.location.pathname, { detail: clickLabel(e.target) })
  }, { capture: true, passive: true })
  const onError = (message: string) => {
    if (errorCount >= MAX_ERRORS) return
    errorCount += 1
    void send('error', window.location.pathname, { detail: message })
  }
  window.addEventListener('error', (e) => onError(e.message || 'Script error'))
  window.addEventListener('unhandledrejection', (e) => onError(String((e.reason as Error | undefined)?.message ?? e.reason ?? 'Unhandled rejection')))
}
