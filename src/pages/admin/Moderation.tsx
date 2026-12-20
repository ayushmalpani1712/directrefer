import { Button, SegmentedTabs } from '@/components/ds'
import { useState, useEffect, useCallback } from 'react'
import { Flag, Ban, CheckCircle2, AlertTriangle } from 'lucide-react'
import { Link } from 'react-router'
import { GAvatar } from '@/components/ui-kit'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { fetchReportsWithUsers, updateReportStatus, dismissReportAndBanUser, logAdminAction, type ReportWithUsers } from '@/lib/db'

const ROLE_NAME: Record<string, string> = { job_seeker: 'Job seeker', student: 'Job seeker', professional: 'Professional', recruiter: 'Recruiter', admin: 'Admin' }

type FilterTab = 'all' | 'open' | 'resolved' | 'dismissed'

export default function AdminModeration() {
  const [reports, setReports] = useState<ReportWithUsers[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<FilterTab>('open')
  const [confirmAction, setConfirmAction] = useState<{
    type: 'dismiss' | 'ban' | 'resolve'
    report: ReportWithUsers
  } | null>(null)

  const loadReports = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchReportsWithUsers()
      setReports(data)
    } catch {
      toast.error('Failed to load reports')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadReports() }, [loadReports])

  const filtered = activeTab === 'all'
    ? reports
    : reports.filter(r => (activeTab === 'open' ? r.status === 'open' || r.status === 'under_review' : r.status === activeTab))

  const countByStatus = (status: string) => reports.filter(r => (status === 'open' ? r.status === 'open' || r.status === 'under_review' : r.status === status)).length

  const handleDismiss = async () => {
    if (!confirmAction || confirmAction.type !== 'dismiss') return
    const report = confirmAction.report
    try {
      const ok = await updateReportStatus(report.id, 'dismissed')
      if (ok) {
        setReports(prev => prev.filter(r => r.id !== report.id))
        toast.success('Report dismissed')
        logAdminAction('dismissed_report', report.id)
      } else {
        toast.error('Failed to dismiss report')
      }
    } catch {
      toast.error('Failed to dismiss report')
    }
    setConfirmAction(null)
  }

  const handleBanAndDismiss = async () => {
    if (!confirmAction || confirmAction.type !== 'ban') return
    const report = confirmAction.report
    try {
      const ok = await dismissReportAndBanUser(report.id, report.target_id)
      if (ok) {
        setReports(prev => prev.filter(r => r.id !== report.id))
        toast.success('User suspended and report resolved')
        logAdminAction('banned_user_from_report', report.target_id, { reportId: report.id })
      } else {
        toast.error('Failed to ban user')
      }
    } catch {
      toast.error('Failed to ban user')
    }
    setConfirmAction(null)
  }

  const handleResolve = async () => {
    if (!confirmAction || confirmAction.type !== 'resolve') return
    const report = confirmAction.report
    try {
      const ok = await updateReportStatus(report.id, 'resolved')
      if (ok) {
        setReports(prev => prev.filter(r => r.id !== report.id))
        toast.success('Report resolved')
        logAdminAction('resolved_report', report.id)
      } else {
        toast.error('Failed to resolve report')
      }
    } catch {
      toast.error('Failed to resolve report')
    }
    setConfirmAction(null)
  }

  const tabs: { key: FilterTab; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'open', label: 'Waiting' },
    { key: 'resolved', label: 'Resolved' },
    { key: 'dismissed', label: 'Dismissed' },
  ]

  const statusBadge = (status: string) => {
    const pill = 'inline-flex items-center gap-1 rounded-full border px-2 py-px text-[11px] font-medium'
    switch (status) {
      case 'open':
      case 'under_review':
        return <span className={`${pill} border-warning/40 text-warning`}><AlertTriangle className="h-3 w-3" />Waiting</span>
      case 'resolved':
        return <span className={`${pill} border-success/30 text-success`}><CheckCircle2 className="h-3 w-3" />Resolved</span>
      case 'dismissed':
        return <span className={`${pill} border-[hsl(var(--surface-border))] text-muted-foreground`}><Ban className="h-3 w-3" />Dismissed</span>
      default:
        return <span className={`${pill} border-[hsl(var(--surface-border))] text-muted-foreground`}>{status}</span>
    }
  }

  return (
    <div className="space-y-6">
      <SegmentedTabs
        label="Filter reports"
        tabs={tabs.map((t) => ({ ...t, count: t.key === 'all' ? reports.length : countByStatus(t.key) }))}
        value={activeTab}
        onChange={setActiveTab}
      />

      {loading ? (
        <div className="rounded-[24px] border border-[hsl(var(--surface-border))] bg-card p-8 text-center text-sm text-muted-foreground" role="status">Loading reports</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[24px] border border-[hsl(var(--surface-border))] bg-card p-10 text-center">
          <Flag className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
          <h2 className="mt-3 text-[15px] font-semibold">No reports here</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {activeTab === 'all' ? 'Nobody has reported a user yet.' : 'No reports with this status.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[hsl(var(--surface-border))] overflow-hidden rounded-[24px] border border-[hsl(var(--surface-border))] bg-card">
          {filtered.map(report => (
            <li key={report.id} className="flex flex-wrap items-start gap-x-4 gap-y-3 px-5 py-4 sm:px-6">
              <GAvatar name={report.reporter_name} userId={report.reporter_id} className="h-10 w-10 shrink-0 text-xs" />
              <div className="min-w-0 flex-1 basis-64">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-sm font-semibold">{report.reporter_name}</span>
                  <span className="text-xs text-muted-foreground">reported</span>
                  <Link to={`/admin/users?q=${encodeURIComponent(report.target_email || report.target_name)}`} className="text-sm font-semibold hover:underline">{report.target_name}</Link>
                  <span className="rounded-full border border-[hsl(var(--surface-border))] px-2 py-px text-[11px] text-muted-foreground">{ROLE_NAME[report.target_role] ?? report.target_role}</span>
                  {statusBadge(report.status)}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-medium text-foreground">{report.reason}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {new Date(report.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                </div>
                {report.description && <p className="mt-2 whitespace-pre-line break-words text-sm text-muted-foreground">{report.description}</p>}
              </div>
              {(report.status === 'open' || report.status === 'under_review') && (
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button size="sm" onClick={() => setConfirmAction({ type: 'resolve', report })}>
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />Resolve
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setConfirmAction({ type: 'dismiss', report })}>Dismiss</Button>
                  <Button variant="danger" size="sm" onClick={() => setConfirmAction({ type: 'ban', report })}>
                    <Ban className="mr-1 h-3.5 w-3.5" />Suspend user
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={confirmAction?.type === 'dismiss'}
        onOpenChange={(open) => { if (!open) setConfirmAction(null) }}
        title="Dismiss this report?"
        description={`The report against ${confirmAction?.type === 'dismiss' ? confirmAction.report.target_name : 'this user'} will be closed with no action taken.`}
        confirmLabel="Dismiss"
        onConfirm={handleDismiss}
      />

      <ConfirmDialog
        open={confirmAction?.type === 'resolve'}
        onOpenChange={(open) => { if (!open) setConfirmAction(null) }}
        title="Mark this report resolved?"
        description={`Mark this report against ${confirmAction?.type === 'resolve' ? confirmAction.report.target_name : ''} as resolved?`}
        confirmLabel="Resolve"
        onConfirm={handleResolve}
      />

      <ConfirmDialog
        open={confirmAction?.type === 'ban'}
        onOpenChange={(open) => { if (!open) setConfirmAction(null) }}
        title="Suspend this user?"
        description={`${confirmAction?.type === 'ban' ? confirmAction.report.target_name : 'This user'} will be suspended and the report marked resolved. You can reactivate the account from Users.`}
        confirmLabel="Suspend user"
        variant="destructive"
        onConfirm={handleBanAndDismiss}
      />
    </div>
  )
}
