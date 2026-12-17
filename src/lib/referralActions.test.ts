import { describe, it, expect, vi } from 'vitest'
import { runReferralAction, type ReferralActionDeps } from './referralActions'
import type { FlowState } from './referralFlow'

const req = { id: 'r1', status: 'requested' as const, pipelineStage: 'requested' as const, progress: 15 }

function makeDeps(result: Awaited<ReturnType<ReferralActionDeps['transition']>>) {
  const applied: FlowState[] = []
  const deps: ReferralActionDeps = {
    transition: vi.fn(async () => result),
    apply: vi.fn((_id: string, s: FlowState) => { applied.push(s) }),
    afterCommit: vi.fn(),
    onError: vi.fn(),
    inflight: new Set<string>(),
  }
  return { deps, applied }
}

describe('runReferralAction', () => {
  it('applies the optimistic state, then the server state, then runs follow-ups', async () => {
    const server = { status: 'accepted', pipelineStage: 'accepted', progress: 75 } as const
    const { deps, applied } = makeDeps({ ok: true, state: server })
    const ok = await runReferralAction(req, 'accept', 'professional', deps)
    expect(ok).toBe(true)
    expect(applied).toEqual([server, server])
    expect(deps.afterCommit).toHaveBeenCalledWith(req, 'accept', server)
    expect(deps.onError).not.toHaveBeenCalled()
  })

  it('rolls back and skips follow-ups when the save fails', async () => {
    const { deps, applied } = makeDeps({ ok: false, error: 'network' })
    const ok = await runReferralAction(req, 'accept', 'professional', deps)
    expect(ok).toBe(false)
    expect(applied[applied.length - 1]).toEqual({ status: 'requested', pipelineStage: 'requested', progress: 15 })
    expect(deps.afterCommit).not.toHaveBeenCalled()
    expect(deps.onError).toHaveBeenCalledWith('network')
  })

  it('passes the database reason to the error handler when there is one', async () => {
    const { deps } = makeDeps({ ok: false, error: 'network', message: 'This professional has no referral slots left this month' })
    await runReferralAction(req, 'accept', 'professional', deps)
    expect(deps.onError).toHaveBeenCalledWith('network', 'This professional has no referral slots left this month')
  })

  it('rolls back on a conflict (row changed elsewhere)', async () => {
    const { deps } = makeDeps({ ok: false, error: 'conflict' })
    expect(await runReferralAction(req, 'cancel', 'requester', deps)).toBe(false)
    expect(deps.onError).toHaveBeenCalledWith('conflict')
    expect(deps.afterCommit).not.toHaveBeenCalled()
  })

  it('refuses an action the actor may not take, without touching state or the server', async () => {
    const { deps } = makeDeps({ ok: true, state: { status: 'accepted', pipelineStage: 'accepted', progress: 75 } })
    expect(await runReferralAction(req, 'accept', 'requester', deps)).toBe(false)
    expect(deps.transition).not.toHaveBeenCalled()
    expect(deps.apply).not.toHaveBeenCalled()
    expect(deps.onError).toHaveBeenCalledWith('not_allowed')
  })

  it('sends only one request when triggered twice quickly', async () => {
    const { deps } = makeDeps({ ok: true, state: { status: 'withdrawn', pipelineStage: 'closed', progress: 0 } })
    const [a, b] = await Promise.all([
      runReferralAction(req, 'cancel', 'requester', deps),
      runReferralAction(req, 'cancel', 'requester', deps),
    ])
    expect(deps.transition).toHaveBeenCalledTimes(1)
    expect([a, b].sort()).toEqual([false, true])
    expect(deps.inflight.size).toBe(0)
  })
})
