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

export async function recordBehaviorAdjustment(
  userId: string,
  adjustment: number,
  reason: string,
  category: string,
): Promise<BehaviorAdjustment | null> {
  const { data, error } = await supabase
    .from('trust_score_adjustments')
    .insert({
      user_id: userId,
      adjustment,
      reason,
      category,
    })
    .select()
    .single()

  if (error) throw error
  return data as BehaviorAdjustment
}

// ── Auto-Adjustment Triggers ───────────────────────────────────────────────

export async function onReferralAccepted(professionalId: string): Promise<void> {
  await recordBehaviorAdjustment(
    professionalId,
    +2,
    'Referral accepted',
    'referral_response',
  )
}

export async function onReferralRejected(professionalId: string): Promise<void> {
  await recordBehaviorAdjustment(
    professionalId,
    -1,
    'Referral rejected',
    'referral_response',
  )
}

export async function onScreeningPassed(candidateId: string): Promise<void> {
  await recordBehaviorAdjustment(
    candidateId,
    +5,
    'Passed screening',
    'screening',
  )
}

// ── Apply Adjustments to Trust Score ───────────────────────────────────────
