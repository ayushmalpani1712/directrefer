import { Button } from '@/components/ds'
import { useBusy } from '@/hooks/useBusy'
import { useState, useEffect, useCallback } from 'react'
import { safeHref } from '@/lib/safeHref'
import { isStoredFileLink, openStoredFile } from '@/lib/fileUrl'
import { CheckCircle2, XCircle, Clock, Loader2, BadgeCheck, Shield, ExternalLink } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { GAvatar } from '@/components/ui-kit'
import { GRADIENTS } from '@/data/constants'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { ListSkeleton } from '@/components/ui/skeleton'
import { logAdminAction } from '@/lib/log'

interface VerificationRequest {
  id: string
  user_id: string
  request_type: 'email_otp' | 'id_card'
  work_email: string | null
  id_card_url: string | null
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  reviewed_at: string | null
  full_name: string
  email: string
  avatar_url: string | null
}

export default function AdminApprovals() {
  const refreshing = useBusy()
  const [requests, setRequests] = useState<VerificationRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState<string | null>(null)

  const loadRequests = useCallback(async () => {
    setLoading(true)
    try {
      const { data: vrData, error: vrError } = await supabase
        .from('verification_requests')
        .select('id, user_id, request_type, work_email, id_card_url, status, created_at, reviewed_at')
        .order('created_at', { ascending: false })

      if (vrError || !vrData) {
        toast.error('Failed to load verification requests')
        setRequests([])
        setLoading(false)
        return
      }

      const userIds = [...new Set(vrData.map(r => r.user_id))]
      const { data: users } = await supabase
        .from('admin_users')
        .select('id, full_name, email, avatar_url')
        .in('id', userIds)

      const userMap = new Map<string, { full_name: string; email: string; avatar_url: string | null }>()
      for (const u of users ?? []) {
        userMap.set(u.id, { full_name: u.full_name, email: u.email, avatar_url: u.avatar_url })
      }

      const mapped: VerificationRequest[] = vrData.map(r => {
        const user = userMap.get(r.user_id)
        return {
          ...r,
          full_name: user?.full_name ?? 'Unknown',
          email: user?.email ?? '',
          avatar_url: user?.avatar_url ?? null,
        }
      })

      const pending = mapped.filter(r => r.status === 'pending')
      const reviewed = mapped.filter(r => r.status !== 'pending')
      setRequests([...pending, ...reviewed])
    } catch {
      toast.error('Failed to load verification requests')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadRequests() }, [loadRequests])

  const handleReview = async (requestId: string, approve: boolean) => {
    setProcessingId(requestId)
    try {
      const { error } = await supabase.rpc('review_verification_request', {
        p_request_id: requestId,
        p_approve: approve,
      })

      if (error) {
        toast.error(`Failed to ${approve ? 'approve' : 'reject'} request`)
        return
      }

      setRequests(prev => prev.map(r =>
        r.id === requestId
          ? { ...r, status: approve ? 'approved' as const : 'rejected' as const, reviewed_at: new Date().toISOString() }
          : r
      ))

      toast.success(approve ? 'Request approved' : 'Request rejected')
      logAdminAction(approve ? 'approved_verification' : 'rejected_verification', requestId)
    } catch {
      toast.error('Operation failed')
    } finally {
      setProcessingId(null)
    }
  }

  const pendingCount = requests.filter(r => r.status === 'pending').length
  const reviewedCount = requests.filter(r => r.status !== 'pending').length

  if (loading) {
    return (
      <div className="space-y-6">
        <ListSkeleton count={5} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <p className="text-body-sm text-muted-foreground tabular">
          {pendingCount} pending, {reviewedCount} reviewed
        </p>
        <Button variant="ghost" size="sm" loading={refreshing.busy} onClick={() => refreshing.run(loadRequests)}>
          <Loader2 className="mr-1 h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {requests.length === 0 ? (
        <Card className="">
          <CardContent className="flex items-center justify-center p-12">
            <div className="text-center">
              <BadgeCheck className="mx-auto h-12 w-12 text-muted-foreground" />
              <h3 className="mt-4 text-lg font-semibold">No Requests</h3>
              <p className="mt-2 text-sm text-muted-foreground">No verification requests to review.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {requests.map(r => (
            <Card key={r.id} className={`${r.status === 'pending' ? 'border-amber-500/20' : ''}`}>
              <CardContent className="flex items-center gap-4 p-4">
                <GAvatar
                  name={r.full_name}
                  color={GRADIENTS[Math.abs(r.user_id.charCodeAt(0)) % GRADIENTS.length]}
                  className="h-10 w-10 shrink-0 text-xs"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold">{r.full_name}</span>
                    <Badge
                      variant="outline"
                      className={
                        r.request_type === 'email_otp'
                          ? 'bg-blue-500/10 text-blue-600 border-blue-500/25'
                          : 'bg-violet-500/10 text-violet-600 border-violet-500/25'
                      }
                    >
                      {r.request_type === 'email_otp' ? (
                        <><BadgeCheck className="mr-1 h-3 w-3" />Email OTP</>
                      ) : (
                        <><Shield className="mr-1 h-3 w-3" />ID Card</>
                      )}
                    </Badge>
                  </div>
                  <div className="truncate text-xs text-muted-foreground">{r.email}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {r.work_email && (
                      <span className="flex items-center gap-1">
                        <BadgeCheck className="h-3 w-3" />
                        Work: {r.work_email}
                      </span>
                    )}
                    {r.request_type === 'id_card' && r.id_card_url && (isStoredFileLink(r.id_card_url) || safeHref(r.id_card_url)) && (
                      <button
                        type="button"
                        onClick={() => { void openStoredFile(r.id_card_url as string).catch((err) => toast.error(err instanceof Error ? err.message : 'Could not open this file')) }}
                        className="flex items-center gap-1 text-primary hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        View ID Card
                      </button>
                    )}
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(r.created_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {r.status === 'pending' ? (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10"
                        disabled={processingId === r.id}
                        onClick={() => handleReview(r.id, true)}
                      >
                        {processingId === r.id ? (
                          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                        )}
                        Approve
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="border-rose-500/30 text-rose-600 hover:bg-rose-500/10"
                        disabled={processingId === r.id}
                        onClick={() => handleReview(r.id, false)}
                      >
                        {processingId === r.id ? (
                          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <XCircle className="mr-1 h-3.5 w-3.5" />
                        )}
                        Reject
                      </Button>
                    </>
                  ) : (
                    <Badge
                      variant="outline"
                      className={
                        r.status === 'approved'
                          ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/25'
                          : 'bg-rose-500/10 text-rose-600 border-rose-500/25'
                      }
                    >
                      {r.status === 'approved' ? (
                        <><CheckCircle2 className="mr-1 h-3 w-3" />Approved</>
                      ) : (
                        <><XCircle className="mr-1 h-3 w-3" />Rejected</>
                      )}
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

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
  job_seeker: 'Job Seeker',
  professional: 'Professional',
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
      toast.success(approve ? 'Role change approved — role switched, old profile archived' : 'Role change rejected')
      logAdminAction(approve ? 'approved_role_change' : 'rejected_role_change', requestId)
    } finally {
      setProcessingId(null)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <h3 className="text-lg font-semibold tracking-tight">Role Change Requests</h3>
        <ListSkeleton count={3} />
      </div>
    )
  }

  const pending = rows.filter(r => r.status === 'pending')
  const reviewed = rows.filter(r => r.status !== 'pending')

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold tracking-tight">Role Change Requests</h3>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{pending.length} pending, {reviewed.length} reviewed</p>
      </div>

      {rows.length === 0 ? (
        <Card className="">
          <CardContent className="flex items-center justify-center p-8">
            <div className="text-center">
              <Shield className="mx-auto h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">No role change requests yet.</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {[...pending, ...reviewed].map(r => (
            <Card key={r.id} className={r.status === 'pending' ? 'border-amber-500/20' : ''}>
              <CardContent className="flex items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold">{r.full_name ?? 'Unknown'}</span>
                    <span className="truncate text-xs text-muted-foreground">{r.email}</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="outline">{ROLE_LABELS[r.from_role] ?? r.from_role}</Badge>
                    <span aria-hidden="true">→</span>
                    <Badge variant="outline" className="border-primary/30 text-primary">{ROLE_LABELS[r.to_role] ?? r.to_role}</Badge>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                    {r.reviewed_at && (
                      <span>reviewed {new Date(r.reviewed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {r.status === 'pending' ? (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10"
                        disabled={processingId === r.id}
                        onClick={() => handleReview(r.id, true)}
                      >
                        {processingId === r.id ? (
                          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                        )}
                        Approve
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="border-rose-500/30 text-rose-600 hover:bg-rose-500/10"
                        disabled={processingId === r.id}
                        onClick={() => handleReview(r.id, false)}
                      >
                        {processingId === r.id ? (
                          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <XCircle className="mr-1 h-3.5 w-3.5" />
                        )}
                        Reject
                      </Button>
                    </>
                  ) : (
                    <Badge
                      variant="outline"
                      className={
                        r.status === 'approved'
                          ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/25'
                          : 'bg-rose-500/10 text-rose-600 border-rose-500/25'
                      }
                    >
                      {r.status === 'approved' ? (
                        <><CheckCircle2 className="mr-1 h-3 w-3" />Approved</>
                      ) : (
                        <><XCircle className="mr-1 h-3 w-3" />Rejected</>
                      )}
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
