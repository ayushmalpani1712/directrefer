import { supabase } from '@/lib/supabase'

export interface BehaviorAdjustment {
  id: string
  user_id: string
  adjustment: number
  reason: string
  category: string
  created_at: string
}

// ── Core Operations ────────────────────────────────────────────────────────

export type TrustEventKind = 'referral_accepted' | 'referral_rejected' | 'screening_passed'

export async function recordTrustEvent(kind: TrustEventKind, refId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('record_trust_event', { p_kind: kind, p_ref: refId })
  if (error) throw error
  return data === true
}

export async function onReferralAccepted(referralId: string): Promise<void> {
  await recordTrustEvent('referral_accepted', referralId)
}

export async function onReferralRejected(referralId: string): Promise<void> {
  await recordTrustEvent('referral_rejected', referralId)
}

export async function onScreeningPassed(attemptId: string): Promise<void> {
  await recordTrustEvent('screening_passed', attemptId)
}
