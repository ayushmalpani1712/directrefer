import { supabase } from '@/lib/supabase'
import { formatDuration, pageName, share } from '@/lib/admin/siteStats'
import type { CsvRow } from '@/lib/admin/insights'

interface Group {
  visits: number
  total_seconds: number
  median_seconds: number
}

export interface TimeSpent {
  from: string
  first_event: string | null
  totals: { visits: number; timed_visits: number; total_seconds: number; median_seconds: number; average_seconds: number; longest_seconds: number }
  sign_in: (Group & { signed_in: boolean })[]
  roles: (Group & { role: string })[]
  devices: (Group & { device: string })[]
  lengths: { under_30s: number; under_2m: number; under_10m: number; over_10m: number }
  days: (Group & { day: string })[]
  pages: { path: string; visits: number; total_seconds: number; average_seconds: number }[]
}

export type TimeSpentResult =
  | { status: 'ok'; data: TimeSpent }
  | { status: 'missing' }
  | { status: 'error' }

export async function fetchTimeSpent(days: number): Promise<TimeSpentResult> {
  const { data, error } = await supabase.rpc('admin_time_spent', { p_days: days })
  if (error) return error.code === 'PGRST202' || error.code === '42883' ? { status: 'missing' } : { status: 'error' }
  if (!data || typeof data !== 'object') return { status: 'error' }
  return { status: 'ok', data: data as TimeSpent }
}

export function longDuration(seconds: number): string {
  if (!seconds || seconds < 1) return '-'
  const s = Math.round(seconds)
  if (s < 3600) return formatDuration(s)
  const hours = Math.floor(s / 3600)
  const minutes = Math.round((s % 3600) / 60)
  return minutes ? `${hours} hr ${minutes} min` : `${hours} hr`
}

export const ROLE_NAME: Record<string, string> = { job_seeker: 'Job seekers', student: 'Job seekers', professional: 'Professionals', recruiter: 'Recruiters' }

export function lengthRows(l: TimeSpent['lengths']): { label: string; value: number }[] {
  return [
    { label: 'Under 30 seconds', value: l.under_30s },
    { label: '30 seconds to 2 minutes', value: l.under_2m },
    { label: '2 to 10 minutes', value: l.under_10m },
    { label: 'Over 10 minutes', value: l.over_10m },
  ]
}

export function timeSummary(t: TimeSpent['totals'], period: string): string {
  if (t.timed_visits === 0) return `No time was recorded in ${period}.`
  const visits = `${t.timed_visits} ${t.timed_visits === 1 ? 'visit' : 'visits'}`
  return `In ${period}, people spent ${longDuration(t.total_seconds)} actively using DirectRefer across ${visits}. A typical visit lasted ${longDuration(t.median_seconds)}.`
}

export function timeNotes(data: TimeSpent): string[] {
  const t = data.totals
  const notes: string[] = []
  if (t.timed_visits === 0) return notes
  if (t.timed_visits < 20) notes.push(`Only ${t.timed_visits} ${t.timed_visits === 1 ? 'visit has' : 'visits have'} a recorded time so far. Treat these numbers as early signs, not as a trend.`)
  if (t.visits > t.timed_visits) notes.push(`${t.visits - t.timed_visits} of ${t.visits} visits have no recorded time. That happens when someone leaves within a second or the browser closes before the time is sent.`)
  if (t.average_seconds >= t.median_seconds * 3 && t.longest_seconds > 0) notes.push(`The average (${longDuration(t.average_seconds)}) is far above the typical visit (${longDuration(t.median_seconds)}) because of a few very long visits. The longest was ${longDuration(t.longest_seconds)}. The typical visit is the fairer number.`)
  const quick = data.lengths.under_30s
  if (quick * 2 > t.timed_visits) notes.push(`${share(quick, t.timed_visits)} of timed visits ended in under 30 seconds.`)
  return notes
}

export function timeRows(data: TimeSpent): CsvRow[] {
  const t = data.totals
  return [
    ['Visits with a recorded time', t.timed_visits],
    ['All visits', t.visits],
    ['Total active seconds', t.total_seconds],
    ['Typical visit in seconds', t.median_seconds],
    ['Average visit in seconds', t.average_seconds],
    ['Longest visit in seconds', t.longest_seconds],
    [],
    ['Visit length', 'Visits'],
    ...lengthRows(data.lengths).map((r): CsvRow => [r.label, r.value]),
    [],
    ['Day', 'Visits', 'Total seconds', 'Typical visit in seconds'],
    ...data.days.map((d): CsvRow => [d.day, d.visits, d.total_seconds, d.median_seconds]),
    [],
    ['Who', 'Visits', 'Total seconds', 'Typical visit in seconds'],
    ...data.sign_in.map((g): CsvRow => [g.signed_in ? 'Signed in' : 'Not signed in', g.visits, g.total_seconds, g.median_seconds]),
    ...data.roles.map((g): CsvRow => [ROLE_NAME[g.role] ?? g.role, g.visits, g.total_seconds, g.median_seconds]),
    [],
    ['Device', 'Visits', 'Total seconds', 'Typical visit in seconds'],
    ...data.devices.map((g): CsvRow => [g.device, g.visits, g.total_seconds, g.median_seconds]),
    [],
    ['Page', 'Visits', 'Total seconds', 'Average seconds'],
    ...data.pages.map((p): CsvRow => [pageName(p.path), p.visits, p.total_seconds, p.average_seconds]),
  ]
}
