import { supabase } from '@/lib/supabase'

// Suspicious-activity detection (database/50-wire-m8-features.sql).
// The table grants no INSERT to clients — report/count run in SECURITY
// DEFINER functions bound to auth.uid(); the admin keeps its existing
// SELECT/UPDATE policies for the review UI. Timestamps are created_at (the
// live table has no detected_at column).

export type SuspiciousActivityType =
  | 'mass_referral'
  | 'rapid_screening'
  | 'bulk_login'
  | 'data_scraper'

export interface SuspiciousActivity {
  id: string
  user_id: string
  activity_type: SuspiciousActivityType
  details: Record<string, unknown>
  ip_address: string | null
  created_at: string
  resolved: boolean
}

const THRESHOLDS: Record<SuspiciousActivityType, { count: number; windowMs: number }> = {
  mass_referral: { count: 10, windowMs: 3_600_000 },
  rapid_screening: { count: 5, windowMs: 3_600_000 },
  bulk_login: { count: 20, windowMs: 3_600_000 },
  data_scraper: { count: 50, windowMs: 3_600_000 },
}

export async function reportSuspiciousActivity(
  type: SuspiciousActivityType,
  details: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.rpc('report_suspicious_activity', {
      p_activity_type: type,
      p_details: details,
    })
    if (error) return { success: false, error: error.message }
    return { success: true }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to report suspicious activity',
    }
  }
}

export async function checkSuspiciousActivity(
  type: SuspiciousActivityType
): Promise<{ isSuspicious: boolean; count: number; threshold?: number; error?: string }> {
  try {
    const threshold = THRESHOLDS[type]
    const windowStart = new Date(Date.now() - threshold.windowMs).toISOString()
    const { data, error } = await supabase.rpc('count_suspicious_activity', {
      p_activity_type: type,
      p_window_start: windowStart,
    })
    if (error) return { isSuspicious: false, count: 0, error: error.message }
    const count = typeof data === 'number' ? data : 0
    return {
      isSuspicious: count > threshold.count,
      count,
      threshold: threshold.count,
    }
  } catch (err) {
    return {
      isSuspicious: false,
      count: 0,
      error: err instanceof Error ? err.message : 'Failed to check suspicious activity',
    }
  }
}

export async function getRecentSuspiciousActivity(
  limit = 20
): Promise<{ activities: SuspiciousActivity[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('suspicious_activity')
      .select('id, user_id, activity_type, details, ip_address, created_at, resolved')
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error) return { activities: [], error: error.message }

    return {
      activities: (data ?? []).map((row) => ({
        id: row.id,
        user_id: row.user_id ?? '',
        activity_type: row.activity_type as SuspiciousActivityType,
        details: (row.details as Record<string, unknown>) ?? {},
        ip_address: row.ip_address,
        created_at: row.created_at,
        resolved: Boolean(row.resolved),
      })),
    }
  } catch (err) {
    return {
      activities: [],
      error: err instanceof Error ? err.message : 'Failed to fetch suspicious activity',
    }
  }
}

export async function logAndCheckActivity(
  type: SuspiciousActivityType,
  details: Record<string, unknown>
): Promise<{ blocked: boolean; error?: string }> {
  await reportSuspiciousActivity(type, details)
  const check = await checkSuspiciousActivity(type)
  return { blocked: check.isSuspicious, error: check.error }
}
