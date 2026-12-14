// ============================================================================
// DirectRefer V2.0 — Database Probe Checks
// ============================================================================
// Probes whether V2 tables exist. Caches in memory + localStorage.
// Used for graceful degradation when tables are missing.
// ============================================================================

import { supabase } from '@/lib/supabase'

const LS_PREFIX = 'dr_v2_probe_'

function readLs(key: string): boolean | null {
  try {
    const v = localStorage.getItem(LS_PREFIX + key)
    if (v === '1') return true
    if (v === '0') return false
  } catch { /* private mode or quota */ }
  return null
}

function writeLs(key: string, val: boolean) {
  try { localStorage.setItem(LS_PREFIX + key, val ? '1' : '0') } catch { /* private mode or quota */ }
}

const inflight = new Map<string, Promise<boolean>>()

async function runProbe(tableName: string, lsKey: string, selectCol: string): Promise<boolean> {
  const ls = readLs(lsKey)
  if (ls !== null) return ls
  try {
    const { error } = await supabase.from(tableName).select(selectCol).limit(1)
    const ok = !error
    writeLs(lsKey, ok)
    return ok
  } catch {
    writeLs(lsKey, false)
    return false
  }
}

function probe(tableName: string, lsKey: string, selectCol: string): Promise<boolean> {
  let p = inflight.get(lsKey)
  if (!p) {
    p = runProbe(tableName, lsKey, selectCol)
    inflight.set(lsKey, p)
  }
  return p
}

export function trustScoresSupported(): Promise<boolean> {
  return probe('trust_scores', 'trust_scores', 'user_id')
}

export function stateHistorySupported(): Promise<boolean> {
  return probe('state_history', 'state_history', 'id')
}

export function screeningSupported(): Promise<boolean> {
  return probe('screening_criteria', 'screening', 'id')
}

export function applicationsSupported(): Promise<boolean> {
  return probe('applications', 'applications', 'id')
}

export function matchesSupported(): Promise<boolean> {
  return probe('matches', 'matches', 'id')
}

export async function getV2FeatureFlags(): Promise<{
  trustScores: boolean
  stateHistory: boolean
  screening: boolean
  applications: boolean
  matches: boolean
}> {
  const [trustScores, stateHistory, screening, applications, matches] = await Promise.all([
    trustScoresSupported(),
    stateHistorySupported(),
    screeningSupported(),
    applicationsSupported(),
    matchesSupported(),
  ])
  return { trustScores, stateHistory, screening, applications, matches }
}

// ── Settings "V2 Migration Status" panel ─────────────────────────────────────
// Fresh probe on every mount (deliberately NOT cached in localStorage, so a
// just-run migration shows up immediately). Presence is classified so that a
// deny-by-default table (42501 permission denied) still counts as existing —
// only "table not in schema cache" is Missing, and anything unclassifiable
// stays Unknown so the panel can never claim All Ready on a failed check.

export const REQUIRED_V2_TABLES = [
  'trust_scores',
  'state_history',
  'screening_criteria',
  'applications',
  'matches',
  'referrals',
  'notifications',
  'job_bookmarks',
  'referral_incentives',
  'job_alerts',
  'password_history',
  'session_invalidations',
  'suspicious_activity',
  'company_members',
  'screening_references',
  'connection_stats',
  'trust_score_adjustments',
] as const

export type TablePresence = 'present' | 'missing' | 'unknown'

async function probePresence(tableName: string): Promise<TablePresence> {
  try {
    const { error } = await supabase.from(tableName).select('*').limit(1)
    if (!error) return 'present'
    const code = (error as { code?: string }).code ?? ''
    const message = (error.message ?? '').toLowerCase()
    if (code === 'PGRST205' || message.includes('could not find the table')) return 'missing'
    if (
      code === '42501' || code === 'PGRST204' || code === '42703' ||
      message.includes('permission denied')
    ) return 'present'
    return 'unknown'
  } catch {
    return 'unknown'
  }
}

export async function checkRequiredTables(): Promise<Record<string, TablePresence>> {
  const entries = await Promise.all(
    REQUIRED_V2_TABLES.map(async (table) => [table, await probePresence(table)] as const),
  )
  return Object.fromEntries(entries)
}
