import { supabase } from '@/lib/supabase'

export interface SiteStats {
  totals: { visits: number; signed_in: number; saw_login: number; page_views: number; one_page: number; median_seconds: number; timed_visits?: number }
  range?: { first_event: string | null; last_event: string | null; from: string }
  previous?: { visits: number; signed_in: number } | null
  roles?: { role: string; visits: number }[]
  days: { day: string; visits: number; signed_in: number }[]
  pages: { path: string; views: number; visits: number; avg_seconds: number }[]
  exits: { path: string; visits: number }[]
  sources: { source: string; visits: number }[]
  devices: { device: string; visits: number }[]
  trouble: { kind: 'rage_click' | 'error' | 'not_found'; path: string; detail: string; times: number; visits: number }[]
}

export type SiteStatsResult =
  | { status: 'ok'; data: SiteStats }
  | { status: 'missing' }
  | { status: 'error' }

export function formatDuration(seconds: number): string {
  if (!seconds || seconds < 1) return '-'
  const s = Math.round(seconds)
  if (s < 60) return `${s} sec`
  const rest = s % 60
  return rest ? `${Math.floor(s / 60)} min ${rest} sec` : `${Math.floor(s / 60)} min`
}

export function share(part: number, total: number): string {
  if (!total) return '-'
  return `${Math.round((part / total) * 100)}%`
}

export function coversWholePeriod(firstEvent: string | null | undefined, from: string | undefined): boolean {
  if (!firstEvent || !from) return true
  return new Date(firstEvent).getTime() <= new Date(from).getTime()
}

export function trackedFor(firstEvent: string, now = Date.now()): string {
  const hours = Math.max(0, (now - new Date(firstEvent).getTime()) / 3_600_000)
  if (hours < 1) return 'less than an hour'
  if (hours < 24) return `${Math.floor(hours)} hour${Math.floor(hours) === 1 ? '' : 's'}`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'}`
}

export function change(now: number, before: number): string {
  if (!before) return now ? 'none in the period before' : 'same as the period before'
  const diff = Math.round(((now - before) / before) * 100)
  if (diff === 0) return 'same as the period before'
  return `${diff > 0 ? 'up' : 'down'} ${Math.abs(diff)}% on the period before`
}

export function summary(t: SiteStats['totals'], period: string): string {
  if (t.visits === 0) return `No visits were recorded in ${period}.`
  const visits = `${t.visits} visit${t.visits === 1 ? '' : 's'}`
  const signed = t.signed_in === 0 ? 'none of them signed in' : `${t.signed_in} signed in`
  const pages = (t.page_views / t.visits).toFixed(1)
  const time = t.median_seconds > 0 ? ` A typical visit lasted ${formatDuration(t.median_seconds)}.` : ''
  return `In ${period} the site had ${visits}, and ${signed}. People opened ${pages} pages per visit on average.${time}`
}

export function troubleDetail(detail: string | null | undefined): string {
  const text = (detail ?? '').trim()
  if (text.startsWith('button:')) return 'a button'
  if (text.startsWith('btn: ')) return `the "${text.slice(5)}" button`
  if (text === 'button') return 'a button'
  return text
}

export function pageName(path: string): string {
  return path === '/' ? 'Home page' : path
}

export async function fetchSiteStats(days: number): Promise<SiteStatsResult> {
  const { data, error } = await supabase.rpc('admin_site_stats', { p_days: days })
  if (error) {
    if (error.code === 'PGRST202' || error.code === '42883') return { status: 'missing' }
    return { status: 'error' }
  }
  if (!data || typeof data !== 'object') return { status: 'error' }
  return { status: 'ok', data: data as SiteStats }
}
