import { fromDb } from '@/lib/referralFlow'
import type { ReferralStatus } from '@/data/constants'

export interface AdminReferral {
  id: string
  job_title: string
  status: ReferralStatus
  created_at: string
  requester_name: string
  professional_name: string
}

export interface RawReferral {
  id: string
  job_title: string | null
  status: string | null
  pipeline_stage: string | null
  created_at: string
  requester_id: string | null
  professional_id: string | null
  deleted_at?: string | null
}

export function toAdminReferral(r: RawReferral, names: Map<string, string>): AdminReferral {
  return {
    id: r.id,
    job_title: r.job_title ?? '',
    status: fromDb(r.status ?? 'pending', r.pipeline_stage),
    created_at: r.created_at,
    requester_name: (r.requester_id && names.get(r.requester_id)) || 'Unknown',
    professional_name: (r.professional_id && names.get(r.professional_id)) || 'Unknown',
  }
}

export function filterAdminReferrals(rows: AdminReferral[], status: string, q: string): AdminReferral[] {
  const term = q.trim().toLowerCase()
  return rows.filter((r) => {
    if (status !== 'all' && r.status !== status) return false
    if (!term) return true
    return [r.requester_name, r.professional_name, r.job_title].join(' ').toLowerCase().includes(term)
  })
}
