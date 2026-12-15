import { selectIn } from '@/lib/chunkedIn'
// ============================================================================
// DirectRefer V2.0 — Client API Layer
// ============================================================================
// Wraps V2 modules for use in React components via Supabase client.
// ============================================================================

import { supabase } from '@/lib/supabase'
import { calculateTrustScore, getTrustScore } from './trust-score'
import type { TrustScore } from './trust-score'
import { recordStateTransition } from './state-history'
import { runScreening } from './screening'
import { createApplication } from './applications'
import type { Application } from './applications'
import type { ScreeningDecision } from './screening'
import { trustScoresSupported, stateHistorySupported, screeningSupported } from './probes'

// ── Trust Scores ───────────────────────────────────────────────────────────

/**
 * Fetch trust score for a professional (cached if recent).
 * Gracefully returns null if V2 tables don't exist yet.
 */
export async function fetchTrustScore(userId: string): Promise<TrustScore | null> {
  try {
    if (!(await trustScoresSupported())) return null
    const existing = await getTrustScore(userId)
    // Recalculate if older than 24 hours
    if (existing) {
      const hoursSince = (Date.now() - new Date(existing.calculated_at).getTime()) / (1000 * 60 * 60)
      if (hoursSince < 24) return existing
    }
    return await calculateTrustScore(userId)
  } catch {
    return null
  }
}

/**
 * Batch fetch trust scores for multiple professionals.
 */
export async function fetchTrustScores(userIds: string[]): Promise<Map<string, TrustScore>> {
  const scores = new Map<string, TrustScore>()
  if (userIds.length === 0 || !(await trustScoresSupported())) return scores
  const { data, error } = await selectIn<TrustScore>(userIds, (c) =>
    supabase.from('trust_scores').select('*').in('user_id', c) as unknown as PromiseLike<{ data: TrustScore[] | null; error: unknown }>)
  if (error) return scores
  for (const row of data) scores.set(row.user_id, row)
  return scores
}

// ── State History ──────────────────────────────────────────────────────────

/**
 * Record a referral state change.
 * Gracefully skips if V2 tables don't exist yet.
 */
export async function recordReferralTransition(
  referralId: string,
  fromState: string | null,
  toState: string,
  triggeredBy: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    if (!(await stateHistorySupported())) return
    await recordStateTransition({
      entity_type: 'referral',
      entity_id: referralId,
      from_state: fromState,
      to_state: toState,
      triggered_by: triggeredBy,
      metadata,
    })
  } catch (e) {
    console.error('Failed to record state transition:', e)
  }
}

// ── Screening ──────────────────────────────────────────────────────────────

/**
 * Run screening for a candidate against a job.
 * Gracefully returns pass-all if V2 tables don't exist yet.
 */
export async function runCandidateScreening(
  candidateId: string,
  jobId: string
): Promise<ScreeningDecision> {
  try {
    if (!(await screeningSupported())) {
      return { all_passed: true, attempts: [], summary: 'Screening not available yet' }
    }
    return await runScreening(candidateId, jobId)
  } catch {
    return { all_passed: true, attempts: [], summary: 'Screening skipped' }
  }
}

// ── Applications ───────────────────────────────────────────────────────────

/**
 * Submit a job application.
 */
export async function submitApplication(params: {
  candidateId: string
  jobId: string
  resumeUrl?: string
  coverLetter?: string
  notes?: string
}): Promise<Application> {
  return createApplication({
    candidate_id: params.candidateId,
    job_id: params.jobId,
    resume_url: params.resumeUrl,
    cover_letter: params.coverLetter,
    notes: params.notes,
  })
}

// ── Notifications (V2 helpers) ─────────────────────────────────────────────

// ── Profile Completeness ───────────────────────────────────────────────────

export type { TrustScore }
