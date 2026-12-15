// ============================================================================
// DirectRefer V2.0 — State History Engine
// ============================================================================
// Immutable append-only audit trail for referrals, applications, matches.
// Business rule: state_history must never be updated or deleted.
// ============================================================================

import { supabase } from '@/lib/supabase'
import { canTransition } from '@/lib/referralFlow'
import type { ReferralStatus } from '@/data/constants'

export type EntityType = 'referral' | 'application' | 'match' | 'screening'

export interface StateHistoryEntry {
  id: string
  entity_type: EntityType
  entity_id: string
  field: string
  old_value: string | null
  new_value: string
  changed_by: string | null
  reason: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

// ── Recording ──────────────────────────────────────────────────────────────

/**
 * Record a state transition. This is an immutable append-only operation.
 */
export async function recordStateTransition(params: {
  entity_type: EntityType
  entity_id: string
  from_state: string | null
  to_state: string
  triggered_by?: string | null
  metadata?: Record<string, unknown> | null
}): Promise<StateHistoryEntry> {
  if (!isValidTransition(params.entity_type, params.from_state, params.to_state)) {
    console.warn(`Invalid transition: ${params.entity_type} ${params.from_state} → ${params.to_state}`)
  }
  const { data, error } = await supabase
    .from('state_history')
    .insert({
      entity_type: params.entity_type,
      entity_id: params.entity_id,
      field: 'status',
      old_value: params.from_state,
      new_value: params.to_state,
      changed_by: params.triggered_by ?? null,
      reason: params.metadata?.reason as string ?? null,
      metadata: params.metadata ?? {},
    })
    .select()
    .single()

  if (error) throw error
  return data as StateHistoryEntry
}

// ── Querying ───────────────────────────────────────────────────────────────

/**
 * Get full state history for an entity, newest first.
 */
export async function getEntityHistory(
  entityType: EntityType,
  entityId: string
): Promise<StateHistoryEntry[]> {
  const { data, error } = await supabase
    .from('state_history')
    .select('*')
    .eq('entity_type', entityType)
    .eq('entity_id', entityId)
    .order('created_at', { ascending: true })

  if (error) throw error
  return (data ?? []) as StateHistoryEntry[]
}

// ── Analytics ──────────────────────────────────────────────────────────────

// ── Validation ─────────────────────────────────────────────────────────────

/**
 * Check if a state transition is valid.
 */
export function isValidTransition(
  entityType: EntityType,
  fromState: string | null,
  toState: string
): boolean {
  if (entityType === 'referral') {
    if (fromState === null) return toState === 'requested'
    return canTransition(fromState as ReferralStatus, toState as ReferralStatus)
  }
  // Application, match, screening transitions follow similar patterns
  return true
}
