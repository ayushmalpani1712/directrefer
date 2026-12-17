import { nextState, type FlowState, type ReferralAction, type ReferralActor } from './referralFlow'
import type { ReferralStatus, PipelineStage } from '@/data/constants'

export type ReferralActionError = 'conflict' | 'network' | 'not_allowed'

export interface ReferralActionDeps {
  transition: (id: string, action: ReferralAction, reason?: string) => Promise<{ ok: true; state: FlowState } | { ok: false; error: 'conflict' | 'network'; message?: string }>
  apply: (id: string, state: FlowState) => void
  afterCommit: <R extends ReferralLike>(req: R, action: ReferralAction, state: FlowState) => void
  onError: (error: ReferralActionError, message?: string) => void
  inflight: Set<string>
}

export interface ReferralLike {
  id: string
  status: ReferralStatus
  pipelineStage: PipelineStage
  progress: number
}

export async function runReferralAction<R extends ReferralLike>(
  req: R,
  action: ReferralAction,
  actor: ReferralActor,
  deps: ReferralActionDeps,
  reason?: string,
): Promise<boolean> {
  if (deps.inflight.has(req.id)) return false
  const target = nextState(req.status, action, actor)
  if (!target) {
    deps.onError('not_allowed')
    return false
  }
  deps.inflight.add(req.id)
  const previous: FlowState = { status: req.status, pipelineStage: req.pipelineStage, progress: req.progress }
  try {
    deps.apply(req.id, target)
    const res = await deps.transition(req.id, action, reason)
    if (!res.ok) {
      deps.apply(req.id, previous)
      if (res.message) deps.onError(res.error, res.message)
      else deps.onError(res.error)
      return false
    }
    deps.apply(req.id, res.state)
    deps.afterCommit(req, action, res.state)
    return true
  } finally {
    deps.inflight.delete(req.id)
  }
}
