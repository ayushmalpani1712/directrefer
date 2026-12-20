import { supabase } from '@/lib/supabase'

export interface SiteStats {
  totals: { visits: number; signed_in: number; saw_login: number; page_views: number; one_page: number; median_seconds: number }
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
