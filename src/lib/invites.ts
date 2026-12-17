import { supabase } from '@/lib/supabase'

export interface InviteLink {
  id: string
  inviter_id: string
  code: string
  target_role: string | null
  uses: number
  max_uses: number | null
  created_at: string
}

export async function generateInviteCode(userId: string, targetRole?: string): Promise<string | null> {
  try {
    const code = `dr-${userId.slice(0, 8)}-${Math.random().toString(36).slice(2, 8)}`
    const { error } = await supabase
      .from('invites')
      .insert({
        inviter_id: userId,
        code,
        target_role: targetRole ?? null,
        uses: 0,
        max_uses: null,
      })
    if (error) return null
    return code
  } catch (err) {
    console.error('generateInviteCode failed:', err)
    return null
  }
}

export async function validateInviteCode(code: string): Promise<{ valid: boolean; inviterId?: string; targetRole?: string }> {
  try {
    const { data, error } = await supabase.rpc('check_invite_code', { p_code: code })
    const row = Array.isArray(data) ? (data[0] as { valid: boolean; target_role: string | null } | undefined) : undefined
    if (error || !row?.valid) return { valid: false }
    return { valid: true, targetRole: row.target_role ?? undefined }
  } catch (err) {
    console.error('validateInviteCode failed:', err)
    return { valid: false }
  }
}

export async function recordInviteUse(code: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc('redeem_invite', { p_code: code })
    return !error && data === true
  } catch (err) {
    console.error('recordInviteUse failed:', err)
    return false
  }
}

export async function fetchUserInviteStats(userId: string): Promise<{ totalInvites: number; successfulSignups: number }> {
  try {
    const { data } = await supabase
      .from('invites')
      .select('uses')
      .eq('inviter_id', userId)
    if (!data) return { totalInvites: 0, successfulSignups: 0 }
    return {
      totalInvites: data.length,
      successfulSignups: data.reduce((sum, i) => sum + (i.uses || 0), 0),
    }
  } catch (err) {
    console.error('fetchUserInviteStats failed:', err)
    return { totalInvites: 0, successfulSignups: 0 }
  }
}

export async function getInviteUrl(code: string): Promise<string> {
  return `${window.location.origin}/login?invite=${code}`
}
