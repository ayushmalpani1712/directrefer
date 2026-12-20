import { supabase } from '@/lib/supabase'

export interface GrowthStats {
  generated_at: string
  roles: { role: string; total: number; last_7: number; last_30: number; returned: number }[]
  weeks: { week: string; professionals: number; job_seekers: number; recruiters: number }[]
  professionals: { registered: number; has_job: number; has_skills: number; open: number; verified: number; complete: number; empty: number; asked: number; returned: number }
  job_seekers: { registered: number; has_resume: number; has_skills: number; complete: number; empty: number; asked: number }
  smart_fill: { role: string; kind: string; times: number }[]
  campaigns?: { source: string; visits: number; signed_in: number; professionals: number }[]
  emails?: { welcome_sent: number; winback_sent: number }
}

export type GrowthResult =
  | { status: 'ok'; data: GrowthStats }
  | { status: 'missing' }
  | { status: 'error' }

export async function fetchGrowthStats(): Promise<GrowthResult> {
  const { data, error } = await supabase.rpc('admin_growth_stats')
  if (error) return error.code === 'PGRST202' || error.code === '42883' ? { status: 'missing' } : { status: 'error' }
  if (!data || typeof data !== 'object') return { status: 'error' }
  return { status: 'ok', data: data as GrowthStats }
}

export interface SmartFillRow {
  role: string
  opened: number
  read: number
  saved: number
  failed: number
}

export function smartFillRows(rows: GrowthStats['smart_fill']): SmartFillRow[] {
  const by = new Map<string, SmartFillRow>()
  for (const r of rows) {
    const row = by.get(r.role) ?? { role: r.role, opened: 0, read: 0, saved: 0, failed: 0 }
    if (r.kind === 'smartfill_open') row.opened += r.times
    if (r.kind === 'smartfill_read') row.read += r.times
    if (r.kind === 'smartfill_saved') row.saved += r.times
    if (r.kind === 'smartfill_failed') row.failed += r.times
    by.set(r.role, row)
  }
  return [...by.values()].sort((a, b) => b.opened - a.opened)
}

export function biggestGap(p: GrowthStats['professionals']): string {
  if (p.registered === 0) return 'No professionals have signed up yet. Getting the first ones in is the whole job right now.'
  if (p.has_job === 0) return `None of the ${p.registered} professionals has added a company and job title. A job seeker cannot judge who to ask, so this is the first thing to fix.`
  if (p.complete === 0) return `${p.has_job} of ${p.registered} professionals added a company and job title, but none has a complete profile.`
  if (p.verified === 0) return `${p.complete} of ${p.registered} professionals have a complete profile, but none is verified yet.`
  return `${p.complete} of ${p.registered} professionals have a complete profile and ${p.verified} are verified.`
}
