import { supabase } from '@/lib/supabase'

export type AppliedMap = Map<string, string>

export async function fetchApplied(): Promise<AppliedMap | null> {
  try {
    const { data, error } = await supabase.from('referral_applied').select('referral_id, applied_at')
    if (error || !Array.isArray(data)) return null
    return new Map(data.map((r) => [String(r.referral_id), String(r.applied_at)]))
  } catch {
    return null
  }
}

export async function markApplied(referralId: string, userId: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.from('referral_applied').insert({ referral_id: referralId, requester_id: userId }).select('applied_at').maybeSingle()
    if (error) return error.code === '23505' ? new Date().toISOString() : null
    return data?.applied_at ? String(data.applied_at) : new Date().toISOString()
  } catch {
    return null
  }
}
