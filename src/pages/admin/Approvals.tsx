import { Button } from '@/components/ds'
import { VerificationQueue } from '@/components/admin/VerificationQueue'
import { useState, useEffect, useCallback } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { ListSkeleton } from '@/components/ui/skeleton'
import { logAdminAction } from '@/lib/log'

export default function AdminApprovals() {
  return (
    <div className="space-y-8">
      <VerificationQueue />
      <RoleChangeRequestsSection />
    </div>
  )
}

interface RoleChangeRequestRow {
  id: string
  user_id: string
  from_role: string
  to_role: string
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  reviewed_at: string | null
  full_name?: string
  email?: string
}

const ROLE_LABELS: Record<string, string> = {
  job_seeker: 'Personal',
  professional: 'Personal (older professional account)',
  recruiter: 'Recruiter',
  admin: 'Admin',
}

function RoleChangeRequestsSection() {
  const [rows, setRows] = useState<RoleChangeRequestRow[]>([])
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('role_change_requests')
        .select('id, user_id, from_role, to_role, status, created_at, reviewed_at')
        .order('created_at', { ascending: false })
      if (error) throw error
      const reqs = (data ?? []) as RoleChangeRequestRow[]
      const ids = [...new Set(reqs.map((r) => r.user_id))]
      const { data: people } = ids.length
        ? await supabase.from('admin_users').select('id, full_name, email').in('id', ids)
        : { data: [] }
      const byId = new Map(((people ?? []) as Array<{ id: string; full_name: string; email: string }>).map((p) => [p.id, p]))
      setRows(reqs.map(r => {
        const u = byId.get(r.user_id)
        return {
          ...r,
          full_name: u?.full_name ?? 'Unknown',
          email: u?.email ?? '',
        }
      }))
    } catch {
      toast.error('Failed to load role change requests')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const handleReview = async (requestId: string, approve: boolean) => {
    setProcessingId(requestId)
    try {
      const { error } = await supabase.rpc(approve ? 'approve_role_change' : 'reject_role_change', {
        p_request_id: requestId,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      setRows(prev => prev.map(r =>
        r.id === requestId
          ? { ...r, status: approve ? 'approved' as const : 'rejected' as const, reviewed_at: new Date().toISOString() }
          : r,
      ))
      toast.success(approve ? 'Role change approved. The role was switched and the old profile archived.' : 'Role change rejected')
      logAdminAction(approve ? 'approved_role_change' : 'rejected_role_change', requestId)
    } finally {
      setProcessingId(null)
    }
  }

  const pending = rows.filter(r => r.status === 'pending')
  const reviewed = rows.filter(r => r.status !== 'pending')
  const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

  return (
    <section className="overflow-hidden rounded-[24px] border border-[hsl(var(--surface-border))] bg-card">
      <div className="p-5 sm:p-6">
        <h2 className="text-[15px] font-semibold tracking-tight">Role change requests</h2>
        <p className="mt-1 text-[13px] text-muted-foreground">{loading ? 'Loading' : `${pending.length} waiting, ${reviewed.length} reviewed`}</p>
      </div>
      {loading ? (
        <div className="border-t border-[hsl(var(--surface-border))] p-5 sm:p-6"><ListSkeleton count={3} /></div>
      ) : rows.length === 0 ? (
        <p className="border-t border-[hsl(var(--surface-border))] p-5 text-sm text-muted-foreground sm:p-6">No role change requests yet.</p>
      ) : (
        <ul className="divide-y divide-[hsl(var(--surface-border))] border-t border-[hsl(var(--surface-border))]">
          {[...pending, ...reviewed].map(r => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 sm:px-6">
              <div className="min-w-0 flex-1 basis-64">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="truncate text-sm font-semibold">{r.full_name ?? 'Unknown'}</span>
                  <span className="truncate text-xs text-muted-foreground">{r.email}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full border border-[hsl(var(--surface-border))] px-2 py-px">{ROLE_LABELS[r.from_role] ?? r.from_role}</span>
                  <span aria-hidden="true">→</span>
                  <span className="rounded-full border border-primary/30 px-2 py-px text-primary">{ROLE_LABELS[r.to_role] ?? r.to_role}</span>
                  <span className="tabular-nums">Asked {day(r.created_at)}</span>
                  {r.reviewed_at && <span className="tabular-nums">Reviewed {day(r.reviewed_at)}</span>}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {r.status === 'pending' ? (
                  <>
                    <Button size="sm" loading={processingId === r.id} onClick={() => handleReview(r.id, true)}>
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5" />Approve
                    </Button>
                    <Button variant="secondary" size="sm" disabled={processingId === r.id} onClick={() => handleReview(r.id, false)}>
                      <XCircle className="mr-1 h-3.5 w-3.5" />Reject
                    </Button>
                  </>
                ) : (
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${r.status === 'approved' ? 'border-success/30 text-success' : 'border-destructive/30 text-destructive'}`}>
                    {r.status === 'approved' ? <><CheckCircle2 className="h-3 w-3" />Approved</> : <><XCircle className="h-3 w-3" />Rejected</>}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
