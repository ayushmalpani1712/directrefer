import { supabase } from '@/lib/supabase'

export type ReferralEmailTemplate = 'referral_request' | 'referral_status' | 'referral_reminder'
export type ReferralEmailResult = 'sent' | 'skipped' | 'failed'

export async function sendReferralEmail(template: ReferralEmailTemplate, referralId: string): Promise<ReferralEmailResult> {
  try {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) return 'failed'
    const res = await fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ template, referral_id: referralId }),
    })
    if (res.status === 200) return 'sent'
    if (res.status === 204 || res.status === 409) return 'skipped'
    return 'failed'
  } catch {
    return 'failed'
  }
}

export async function sendMessageEmail(conversationId: string): Promise<ReferralEmailResult> {
  try {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) return 'failed'
    const res = await fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ template: 'new_message', conversation_id: conversationId }),
    })
    if (res.status === 200) return 'sent'
    if (res.status === 204 || res.status === 409) return 'skipped'
    return 'failed'
  } catch {
    return 'failed'
  }
}

export interface WinbackPreview {
  eligible: number
  already_sent: number
  recipients: { name: string; asked: number; waiting: number }[]
  sample: { subject: string; text: string }
}

export interface WinbackResult {
  sent: number
  skipped?: number
  failed: number
}

async function postAccountEmail(body: Record<string, string>): Promise<Response | null> {
  try {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) return null
    return await fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    })
  } catch {
    return null
  }
}

export type WelcomeEmailResult = 'sent' | 'settled' | 'off' | 'failed'

export async function sendWelcomeEmail(): Promise<WelcomeEmailResult> {
  const res = await postAccountEmail({ template: 'professional_welcome' })
  if (!res) return 'failed'
  if (res.status === 200) return 'sent'
  if (res.status === 409 || res.status === 403) return 'settled'
  if (res.status === 204) return 'off'
  return 'failed'
}

export async function fetchWinbackPreview(): Promise<WinbackPreview | null> {
  const res = await postAccountEmail({ template: 'professional_winback', mode: 'preview' })
  if (!res || res.status !== 200) return null
  const json = await res.json().catch(() => null) as { data?: WinbackPreview } | null
  return json?.data && Array.isArray(json.data.recipients) ? json.data : null
}

export async function sendWinback(mode: 'test' | 'send'): Promise<WinbackResult | null> {
  const res = await postAccountEmail({ template: 'professional_winback', mode })
  if (!res || res.status !== 200) return null
  const json = await res.json().catch(() => null) as { data?: WinbackResult } | null
  return json?.data && typeof json.data.sent === 'number' ? json.data : null
}

export const WELCOME_WINDOW_DAYS = 14

export function shouldTryWelcome({ role, createdAt, settled, triedThisVisit, now = Date.now() }: { role: string | null; createdAt?: string | null; settled: boolean; triedThisVisit: boolean; now?: number }): boolean {
  if (role !== 'professional' || !createdAt || settled || triedThisVisit) return false
  const age = now - new Date(createdAt).getTime()
  return Number.isFinite(age) && age >= 0 && age <= WELCOME_WINDOW_DAYS * 86_400_000
}
