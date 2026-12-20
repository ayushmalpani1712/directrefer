import { supabase } from '@/lib/supabase'

export interface InsightCounts {
  signups: number
  requests: number
  answered: number
  accepted: number
}

export interface Insights {
  generated_at: string
  days: number
  from: string
  summary: { now: InsightCounts; before: InsightCounts }
  signup_days: { day: string; professionals: number; job_seekers: number; recruiters: number }[]
  people: {
    total: number
    active_7: number
    active_30: number
    came_back: number
    quiet_30: number
    roles: { role: string; total: number; active_7: number; active_30: number; came_back: number }[]
  }
  job_seekers: { registered: number; started: number; has_resume: number; complete: number; asked: number; accepted: number; referred: number }
  professionals: { registered: number; has_job: number; complete: number; open: number; verified: number; asked: number; answered: number; accepted: number; referred: number }
  referrals: { total: number; waiting: number; accepted: number; declined: number; expired: number; referred: number; replied: number; reply_hours: number | null }
  referral_weeks: { week: string; sent: number; accepted: number; declined: number; expired: number; waiting: number }[]
  shares: { kind: string; links: number; opens: number; new_links: number }[]
}

export type InsightsResult =
  | { status: 'ok'; data: Insights }
  | { status: 'missing' }
  | { status: 'error' }

export async function fetchInsights(days: number): Promise<InsightsResult> {
  const { data, error } = await supabase.rpc('admin_insights', { p_days: days })
  if (error) return error.code === 'PGRST202' || error.code === '42883' ? { status: 'missing' } : { status: 'error' }
  if (!data || typeof data !== 'object') return { status: 'error' }
  return { status: 'ok', data: data as Insights }
}

export interface Step {
  label: string
  value: number
}

export function seekerSteps(s: Insights['job_seekers']): Step[] {
  return [
    { label: 'Signed up', value: s.registered },
    { label: 'Started their profile', value: s.started },
    { label: 'Uploaded a resume', value: s.has_resume },
    { label: 'Finished their profile', value: s.complete },
    { label: 'Asked for a referral', value: s.asked },
    { label: 'Had a request accepted', value: s.accepted },
    { label: 'Was referred', value: s.referred },
  ]
}

export function professionalSteps(p: Insights['professionals']): Step[] {
  return [
    { label: 'Signed up', value: p.registered },
    { label: 'Added company and job title', value: p.has_job },
    { label: 'Finished their profile', value: p.complete },
    { label: 'Open to referrals', value: p.open },
    { label: 'Verified', value: p.verified },
    { label: 'Received a request', value: p.asked },
    { label: 'Replied to a request', value: p.answered },
    { label: 'Accepted a request', value: p.accepted },
    { label: 'Submitted a referral', value: p.referred },
  ]
}

export function weakestStep(steps: Step[]): Step | null {
  const total = steps[0]?.value ?? 0
  if (total === 0) return null
  let worst: Step | null = null
  for (const step of steps.slice(1)) {
    if (!worst || step.value < worst.value) worst = step
  }
  return worst && worst.value < total ? worst : null
}

export function replyTime(hours: number | null | undefined): string {
  if (hours === null || hours === undefined) return '-'
  if (hours < 1) return 'Under an hour'
  if (hours < 48) return `${Math.round(hours)} hours`
  return `${Math.round(hours / 24)} days`
}

function people(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

export function attention(i: Insights): string[] {
  const out: string[] = []
  const r = i.referrals
  if (r.waiting > 0) out.push(`${people(r.waiting, 'referral request is', 'referral requests are')} still waiting for a reply from a professional.`)
  if (r.total > 0 && r.expired > 0) out.push(`${r.expired} of ${r.total} referral requests ran out of time with no reply. Reminding professionals sooner would help most here.`)
  const p = i.professionals
  if (p.registered > 0 && p.has_job === 0) out.push(`None of the ${p.registered} professionals has added a company and job title, so job seekers cannot tell who to ask.`)
  else if (p.registered > 0 && p.complete < p.registered) out.push(`${p.complete} of ${p.registered} professionals have a finished profile.`)
  const s = i.job_seekers
  if (s.registered > 0 && s.asked < s.registered) out.push(`${s.asked} of ${s.registered} job seekers have asked for a referral. The other ${s.registered - s.asked} signed up but never asked.`)
  if (s.registered > 0 && s.started < s.registered) out.push(`${people(s.registered - s.started, 'job seeker has', 'job seekers have')} an almost empty profile.`)
  if (i.people.quiet_30 > 0) out.push(`${people(i.people.quiet_30, 'account has', 'accounts have')} not signed in for over 30 days.`)
  return out
}

export type CsvRow = (string | number | null | undefined)[]

export function toCsv(rows: CsvRow[]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          let text = cell === null || cell === undefined ? '' : String(cell)
          if (/^[=+\-@\t\r]/.test(text) && typeof cell !== 'number') text = `'${text}`
          return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
        })
        .join(','),
    )
    .join('\r\n')
}

export function downloadCsv(name: string, rows: CsvRow[]): void {
  const blob = new Blob([String.fromCharCode(0xfeff) + toCsv(rows)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `directrefer-${name}-${new Date().toLocaleDateString('en-CA')}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
