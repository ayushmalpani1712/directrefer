import { hasCookieConsent } from '@/lib/cookie-consent'
import { captureUTMFromURL, getReferrerSource, getStoredUTMParams } from '@/lib/analytics'
import { supabase } from '@/lib/supabase'

export type SmartFillStage = 'open' | 'read' | 'saved' | 'failed'
export type SiteEventKind = 'view' | 'leave' | 'rage_click' | 'error' | 'not_found' | `smartfill_${SmartFillStage}`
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
const IDLE_MS = 60_000
const NO_TRACK_KEY = 'dr_no_track'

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
  const parts: string[] = []
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      const text = (node.textContent || '').replace(/\s+/g, ' ').trim()
      if (text) parts.push(text)
    } else node.childNodes.forEach(walk)
  }
  walk(control)
  return parts.length === 1 ? `btn: ${parts[0].slice(0, 40)}` : 'button'
}

export function shouldTrack({ webdriver, dev, path }: { webdriver: boolean; dev: boolean; path: string }): boolean {
  if (webdriver || dev) return false
  return !path.startsWith('/admin')
}

export function campaignSource(source?: string, campaign?: string): string | undefined {
  const clean = (v?: string) => (v ?? '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28)
  const s = clean(source)
  if (!s) return undefined
  const c = clean(campaign)
  return c ? `${s}/${c}` : s
}

export function visitSource({ utm, referrer, ownHost }: { utm?: string; referrer: string | null; ownHost: string }): string | null {
  if (utm) return utm.slice(0, 60)
  if (!referrer) return 'direct'
  if (referrer === ownHost) return null
  return referrer.slice(0, 60)
}

export function activeSeconds(marks: number[]): number {
  let total = 0
  for (let i = 1; i < marks.length; i += 1) {
    const gap = marks[i] - marks[i - 1]
    if (gap > 0 && gap <= IDLE_MS) total += gap
  }
  return Math.round(total / 1000)
}

export function markAdminBrowser(): void {
  try {
    localStorage.setItem(NO_TRACK_KEY, '1')
  } catch {
    return
  }
}

function optedOut(): boolean {
  try {
    return localStorage.getItem(NO_TRACK_KEY) === '1'
  } catch {
    return false
  }
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

const landedUtm = typeof window === 'undefined' ? {} : captureUTMFromURL()

let memoryVisit: string | null = null
let token: string | null = null
let ready: Promise<void> | null = null
let disabled = false
let currentPath: string | null = null
let activeMs = 0
let lastMark: number | null = null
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
  if (disabled || !url || !anonKey || typeof window === 'undefined' || optedOut()) return false
  return shouldTrack({ webdriver: navigator.webdriver === true, dev: import.meta.env.DEV, path })
}

function source(): string | null {
  if (sourceSent) return null
  sourceSent = true
  const utm = landedUtm.source ? landedUtm : getStoredUTMParams()
  return visitSource({ utm: campaignSource(utm.source, utm.campaign), referrer: getReferrerSource(), ownHost: window.location.hostname })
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

function mark(): void {
  const now = Date.now()
  if (lastMark !== null && now - lastMark <= IDLE_MS) activeMs += now - lastMark
  lastMark = now
}

function flushLeave(): void {
  if (!currentPath || lastMark === null) return
  mark()
  const seconds = Math.min(Math.round(activeMs / 1000), MAX_SECONDS)
  activeMs = 0
  lastMark = null
  if (seconds >= 1) void send('leave', currentPath, { seconds })
}

export function trackView(path: string): void {
  flushLeave()
  currentPath = path
  activeMs = 0
  lastMark = Date.now()
  void send('view', path)
}

export function trackSmartFill(stage: SmartFillStage, detail?: string): void {
  if (typeof window === 'undefined') return
  void send(`smartfill_${stage}`, window.location.pathname, { detail })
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
    else if (currentPath) lastMark = Date.now()
  })
  window.addEventListener('pagehide', flushLeave)
  for (const name of ['pointerdown', 'keydown', 'scroll', 'pointermove', 'touchstart']) {
    window.addEventListener(name, () => { if (currentPath && document.visibilityState === 'visible') mark() }, { capture: true, passive: true })
  }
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
