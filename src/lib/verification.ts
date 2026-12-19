import { supabase } from '@/lib/supabase'

export type VerificationLevel = 'work_email' | 'profile_review'
export type VerificationStatus = 'active' | 'pending_review' | 'needs_info' | 'rejected' | 'expired' | 'revoked'

export interface VerificationRecord {
  id: string
  level: VerificationLevel
  status: VerificationStatus
  company_domain: string | null
  company_name: string | null
  profile_url: string | null
  flags: string[]
  user_note: string | null
  admin_note: string | null
  verified_at: string | null
  expires_at: string | null
  created_at: string
}

export type VerificationState = 'none' | 'active' | 'expiring' | 'pending_review' | 'needs_info' | 'rejected' | 'expired' | 'revoked'

export interface VerificationSummary {
  state: VerificationState
  record: VerificationRecord | null
  daysLeft: number | null
}

export const VERIFICATION_COLUMNS = 'id, level, status, company_domain, company_name, profile_url, flags, user_note, admin_note, verified_at, expires_at, created_at'
export const EXPIRING_WITHIN_DAYS = 30

const OPEN: VerificationStatus[] = ['active', 'pending_review', 'needs_info']
const DAY_MS = 86_400_000

export function formatMonthYear(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export function summariseVerification(records: VerificationRecord[], level: VerificationLevel, now: Date = new Date()): VerificationSummary {
  const mine = records.filter((r) => r.level === level).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const record = mine.find((r) => OPEN.includes(r.status)) ?? mine[0] ?? null
  if (!record) return { state: 'none', record: null, daysLeft: null }
  if (record.status !== 'active') return { state: record.status, record, daysLeft: null }
  if (!record.expires_at) return { state: 'active', record, daysLeft: null }
  const daysLeft = Math.ceil((new Date(record.expires_at).getTime() - now.getTime()) / DAY_MS)
  if (daysLeft <= 0) return { state: 'expired', record, daysLeft: 0 }
  return { state: daysLeft <= EXPIRING_WITHIN_DAYS ? 'expiring' : 'active', record, daysLeft }
}

export interface VerificationCopy {
  chip: string
  tone: 'good' | 'warn' | 'neutral'
  body: string
  action: string | null
}

export function verificationCopy(level: VerificationLevel, summary: VerificationSummary): VerificationCopy {
  const { state, record, daysLeft } = summary
  const work = level === 'work_email'
  const start = work ? 'Verify work email' : 'Ask for a review'
  const again = work ? 'Verify again' : 'Ask for a new review'
  const checked = work
    ? `You entered a code sent to an @${record?.company_domain ?? 'company'} address in ${formatMonthYear(record?.verified_at)}.`
    : `We compared your LinkedIn profile with this one in ${formatMonthYear(record?.verified_at)}. It does not confirm your current employer.`

  switch (state) {
    case 'active':
      return { chip: work ? 'Verified' : 'Reviewed', tone: 'good', body: `${checked} Valid until ${formatMonthYear(record?.expires_at)}.`, action: null }
    case 'expiring':
      return { chip: `Expires in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`, tone: 'warn', body: `${checked} ${work ? 'Verify again to keep the badge.' : 'Ask for a new review to keep the badge.'}`, action: again }
    case 'pending_review':
      return {
        chip: 'With a reviewer',
        tone: 'neutral',
        body: work
          ? 'Your code was right. A reviewer is checking this one before the badge shows. You will get a notification.'
          : 'A reviewer is comparing your LinkedIn profile with this one. You will get a notification.',
        action: null,
      }
    case 'needs_info':
      return { chip: 'More information needed', tone: 'warn', body: record?.admin_note || 'A reviewer asked for more information.', action: work ? 'Try another work email' : 'Send reply' }
    case 'rejected':
      return { chip: 'Not approved', tone: 'warn', body: record?.admin_note || 'A reviewer did not approve this.', action: work ? 'Try another work email' : again }
    case 'revoked':
      return { chip: 'Removed', tone: 'warn', body: record?.admin_note || 'A reviewer removed this verification.', action: again }
    case 'expired':
      return { chip: 'Expired', tone: 'warn', body: record?.admin_note === 'Company on the profile changed' ? 'You changed your company, so the old badge was removed.' : 'This check has run out.', action: again }
    default:
      return {
        chip: 'Not done',
        tone: 'neutral',
        body: work
          ? 'We send a 6-digit code to your company email. It takes about a minute and the badge lasts 6 months.'
          : 'No company mailbox? A reviewer compares your LinkedIn profile with this one. It shows "Profile reviewed" and does not claim your current employer.',
        action: start,
      }
  }
}

const FLAG_LABELS: Record<string, string> = {
  company_mismatch: 'Email domain does not match the profile company',
  duplicate_email: 'Same work email is verified on another account',
}

export function flagLabel(flag: string): string {
  return FLAG_LABELS[flag] ?? flag.replace(/_/g, ' ')
}

export async function fetchMyVerifications(userId: string): Promise<VerificationRecord[]> {
  const { data, error } = await supabase
    .from('professional_verifications')
    .select(VERIFICATION_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as VerificationRecord[]
}

export interface VerificationActionResult {
  ok: boolean
  review?: boolean
  message: string
}

export async function sendWorkEmailCode(email: string): Promise<VerificationActionResult> {
  try {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) return { ok: false, message: 'Your session expired. Sign in again.' }
    const res = await fetch('/api/work-email-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ email }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) return { ok: false, message: body?.error || 'We could not send the code. Try again.' }
    return { ok: true, message: body?.message || 'Code sent. Check your work inbox.' }
  } catch {
    return { ok: false, message: 'We could not send the code. Check your connection and try again.' }
  }
}

export async function submitWorkEmailCode(userId: string, code: string): Promise<VerificationActionResult> {
  const { data, error } = await supabase.rpc('verify_work_email_otp', { p_user_id: userId, p_code: code })
  if (error) return { ok: false, message: 'We could not check the code. Try again.' }
  if (data?.success) return { ok: true, message: data.message || 'Work email verified.' }
  if (data?.review) return { ok: true, review: true, message: data.message || 'A reviewer will check this one.' }
  return { ok: false, message: data?.message || 'That code is not right. Try again.' }
}

export async function requestProfileReview(note: string): Promise<VerificationActionResult> {
  const { data, error } = await supabase.rpc('request_profile_review', { p_note: note.trim() || null })
  if (error) return { ok: false, message: 'We could not send this. Try again.' }
  return { ok: !!data?.success, message: data?.message || (data?.success ? 'Sent to a reviewer.' : 'We could not send this.') }
}

export type AdminVerificationAction = 'approve' | 'reject' | 'needs_info' | 'revoke'

export async function adminReviewVerification(id: string, action: AdminVerificationAction, note?: string): Promise<VerificationActionResult> {
  const { data, error } = await supabase.rpc('admin_review_verification', { p_id: id, p_action: action, p_note: note?.trim() || null })
  if (error) return { ok: false, message: 'The action failed. Try again.' }
  return { ok: !!data?.success, message: data?.message || (data?.success ? 'Done' : 'The action failed.') }
}

export interface QueueItem extends VerificationRecord {
  user_id: string
  full_name: string
  email: string
}

export async function fetchVerificationQueue(): Promise<QueueItem[]> {
  const { data, error } = await supabase
    .from('professional_verifications')
    .select(`user_id, ${VERIFICATION_COLUMNS}`)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as Array<VerificationRecord & { user_id: string }>
  const ids = [...new Set(rows.map((r) => r.user_id))]
  const { data: people } = ids.length
    ? await supabase.from('admin_users').select('id, full_name, email').in('id', ids)
    : { data: [] }
  const byId = new Map(((people ?? []) as Array<{ id: string; full_name: string | null; email: string | null }>).map((p) => [p.id, p]))
  return rows.map((r) => ({ ...r, full_name: byId.get(r.user_id)?.full_name || 'Unknown', email: byId.get(r.user_id)?.email || '' }))
}
