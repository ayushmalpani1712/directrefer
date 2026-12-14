import { describe, it, expect } from 'vitest'
import { toAdminReferral, filterAdminReferrals } from './adminReferrals'

const raw = (status: string, stage: string | null, extra = {}) => ({ id: status + stage, job_title: 'SDE', status, pipeline_stage: stage, created_at: '2026-12-01T00:00:00Z', requester_id: 'a', professional_id: 'b', ...extra })
const names = new Map([['a', 'Asha'], ['b', 'Ravi']])

describe('admin referrals', () => {
  it('maps database statuses to the statuses the filter offers', () => {
    expect(toAdminReferral(raw('pending', null), names).status).toBe('requested')
    expect(toAdminReferral(raw('rejected', 'closed'), names).status).toBe('declined')
  })
  it('filters by app status and by name or role text', () => {
    const rows = [toAdminReferral(raw('pending', null), names), toAdminReferral(raw('rejected', 'closed'), names)]
    expect(filterAdminReferrals(rows, 'declined', '')).toHaveLength(1)
    expect(filterAdminReferrals(rows, 'all', 'ravi')).toHaveLength(2)
    expect(filterAdminReferrals(rows, 'all', 'nobody')).toHaveLength(0)
  })
})
