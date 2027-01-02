import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { useBusy } from '@/hooks/useBusy'
import { useState, useEffect, useMemo } from 'react'
import { FileText, Search } from 'lucide-react'
import { EmptyState } from '@/components/ui-kit'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button, PageHeader, StatusBadge, statusLabel } from '@/components/ds'
import { ProfileStats } from '@/components/profile/ProfileShell'
import { useAuth } from '@/context/AuthContext'
import { toast } from 'sonner'
import { Link } from 'react-router'
import type { ApplicationStatus, Application } from '@/lib/v2/applications'

const STATUS_TABS: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'screening', label: 'Screening' },
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'interview', label: 'Interview' },
  { key: 'offered', label: 'Offered' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'rejected', label: statusLabel('rejected') },
  { key: 'withdrawn', label: 'Withdrawn' },
]

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return dateStr
  }
}

interface JobInfo {
  title?: string
  company?: string
  location?: string
}

export default function Applications() {
  const { user } = useAuth()
  const [applications, setApplications] = useState<(Application & { jobs?: JobInfo })[]>([])
  const [loading, setLoading] = useState(true)
  const [withdrawId, setWithdrawId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    if (!user) return
    let cancelled = false

    async function loadApplications() {
      try {
        const { getCandidateApplications } = await import('@/lib/v2/applications')
        const apps = await getCandidateApplications(user!.id)
        if (!cancelled) setApplications(apps as (Application & { jobs?: JobInfo })[])
      } catch (err) {
        console.error('Failed to load applications:', err)
        toast.error('Failed to load applications')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadApplications()
    return () => { cancelled = true }
  }, [user?.id])

  const stats = useMemo(() => {
    const total = applications.length
    const submitted = applications.filter((a) => a.status === 'submitted').length
    const screening = applications.filter((a) => a.status === 'screening').length
    const shortlisted = applications.filter((a) => a.status === 'shortlisted').length
    return { total, submitted, screening, shortlisted }
  }, [applications])

  const filtered = useMemo(() => {
    let list = applications
    if (activeTab !== 'all') {
      list = list.filter((a) => a.status === activeTab)
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      list = list.filter((a) => {
        const job = a.jobs
        return (
          job?.title?.toLowerCase().includes(q) ||
          job?.company?.toLowerCase().includes(q) ||
          false
        )
      })
    }
    return list
  }, [applications, activeTab, searchQuery])

  const withdrawing = useBusy()
  const handleWithdraw = (appId: string) => withdrawing.run(async () => {
    if (!user) return
    try {
      const { withdrawApplication } = await import('@/lib/v2/applications')
      await withdrawApplication(appId, user.id)
      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status: 'withdrawn' as ApplicationStatus } : a))
      )
      toast.success('Application withdrawn')
    } catch (err) {
      console.error('Failed to withdraw application:', err)
      toast.error('Failed to withdraw application')
    }
  }, appId)

  if (loading) {
    return (
      <div className="space-y-6 py-4 md:py-6">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-muted/50 md:w-48" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-muted/50 md:h-24" />
          ))}
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-muted/50 md:h-28" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader inBar className="mb-0 md:mb-0" title="Job applications" description="Track your job applications and their status" />

      <ProfileStats
        items={[
          { label: 'Total', value: stats.total },
          { label: 'Submitted', value: stats.submitted },
          { label: 'Screening', value: stats.screening },
          { label: 'Shortlisted', value: stats.shortlisted },
        ]}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="w-full justify-start overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:w-fit">
            {STATUS_TABS.map((tab) => (
              <TabsTrigger key={tab.key} value={tab.key} className="shrink-0 whitespace-nowrap text-[15px]">
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by company or role"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search applications by company or role"
              className="h-11 w-full rounded-md border border-v3-field bg-v3-canvas pl-9 pr-3 text-base text-v3-ink placeholder:text-v3-faint focus:border-v3-brand focus:outline focus:outline-1 focus:outline-v3-brand sm:h-10 sm:w-64 sm:text-[15px]"
            />
          </div>
        </div>

        <TabsContent value={activeTab}>
          {filtered.length === 0 ? (
            <EmptyState
              icon={FileText}
              title={activeTab === 'all' ? 'No applications yet' : `No ${STATUS_TABS.find((t) => t.key === activeTab)?.label.toLowerCase()} applications`}
              description={activeTab === 'all' ? 'Start applying to jobs to track your applications here.' : 'Try a different filter.'}
              primaryCtaLabel={activeTab === 'all' ? 'Browse jobs' : undefined}
              primaryCtaHref="/app/browse-jobs"
            />
          ) : (
            <ul className="mt-5 divide-y divide-v3-line overflow-hidden rounded-xl border border-v3-line bg-card shadow-xs">
              {filtered.map((app) => {
                const job = app.jobs
                return (
                  <li key={app.id} className="relative flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-v3-grey sm:flex-row sm:items-center sm:gap-5 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-base font-semibold leading-snug tracking-[-0.01em]">
                        <Link to={`/jobs/${app.job_id ?? ''}`} className="tap-target after:absolute after:inset-0">{job?.title || 'Untitled position'}</Link>
                      </h2>
                      <p className="mt-0.5 text-[15px] text-v3-mute">{[job?.company || 'Unknown company', job?.location].filter(Boolean).join(', ')}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-sm text-v3-mute">{formatDate(app.submitted_at)}</span>
                      <StatusBadge status={app.status} />
                      {app.status === 'screening' && (
                        <Button size="sm" className="relative z-10" asChild><Link to={`/app/screening/${app.job_id}`}>Take screening</Link></Button>
                      )}
                      {(app.status === 'submitted' || app.status === 'screening') && (
                        <Button variant="secondary" size="sm" className="relative z-10" loading={withdrawing.busyKey === app.id} disabled={withdrawing.busy} onClick={() => setWithdrawId(app.id)}>Withdraw</Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </TabsContent>
      </Tabs>
      <ConfirmDialog
        open={withdrawId !== null}
        onOpenChange={(o) => { if (!o) setWithdrawId(null) }}
        title="Withdraw this application?"
        description="Your application will be marked as withdrawn."
        confirmLabel="Withdraw"
        onConfirm={() => { const id = withdrawId; setWithdrawId(null); if (id) void handleWithdraw(id) }}
      />
    </div>
  )
}
