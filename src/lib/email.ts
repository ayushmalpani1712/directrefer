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
