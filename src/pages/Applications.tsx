import { useBusy } from '@/hooks/useBusy'
import { useState, useEffect, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Briefcase, Calendar, Building2, FileText, XCircle, Search, Clock, Star, ClipboardList } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { EmptyState } from '@/components/ui-kit'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { PageHeader, StatGrid, StatTile, StatusBadge, statusLabel } from '@/components/ds'
import { useAuth } from '@/context/AuthContext'
import { toast } from 'sonner'
import { Link, useNavigate } from 'react-router'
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
  const navigate = useNavigate()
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
      <PageHeader className="mb-0 md:mb-0" title="My Applications" description="Track your job applications and their status" />

      <StatGrid>
        <StatTile label="Total applications" value={stats.total} icon={Briefcase} />
        <StatTile label="Submitted" value={stats.submitted} icon={FileText} />
        <StatTile label="Screening" value={stats.screening} icon={Clock} />
        <StatTile label="Shortlisted" value={stats.shortlisted} icon={Star} />
      </StatGrid>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="w-full justify-start overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:w-fit">
            {STATUS_TABS.map((tab) => (
              <TabsTrigger key={tab.key} value={tab.key} className="whitespace-nowrap shrink-0 px-2.5 py-2 text-[11px] sm:px-4 sm:py-2.5 sm:text-xs">
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by company or role..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search applications by company or role"
              className="h-10 w-full rounded-lg border border-input bg-transparent pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:outline-none focus:ring-2 focus:ring-primary/10 sm:h-9 sm:w-64"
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
              primaryCtaHref="/job-seeker/browse-jobs"
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((app, idx) => {
                const job = app.jobs
                return (
                  <motion.div
                    key={app.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: idx * 0.03 }}
                  >
                    <Card
                      className="cursor-pointer transition-all duration-200 hover:border-border/80 active:scale-[0.99]"
                      onClick={() => navigate(`/jobs/${app.job_id ?? ''}`)}
                    >
                      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-4">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <Briefcase className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground truncate">
                              {job?.title || 'Untitled Position'}
                            </div>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <Building2 className="h-3 w-3" />
                                {job?.company || 'Unknown Company'}
                              </span>
                              {job?.location && (
                                <>
                                  <span className="text-slate-600">·</span>
                                  <span>{job.location}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatDate(app.submitted_at)}
                          </div>
                          <StatusBadge status={app.status} />
                          {app.status === 'screening' && (
                            <Button
                              size="sm"
                              className="inline-flex h-10 rounded-lg sm:h-8"
                              asChild
                            >
                              <Link to={`/job-seeker/screening/${app.job_id}`} onClick={(e) => e.stopPropagation()}><ClipboardList className="mr-1 h-3.5 w-3.5" /> Take screening</Link>
                            </Button>
                          )}
                          {(app.status === 'submitted' || app.status === 'screening') && (
                            <Button
                              variant="outline"
                              size="sm"
                              loading={withdrawing.busyKey === app.id}
                              disabled={withdrawing.busy}
                              onClick={(e) => { e.stopPropagation(); setWithdrawId(app.id) }}
                              className="h-10 rounded-lg sm:h-8 border-rose-500/30 text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
                            >
                              <XCircle className="mr-1 h-3.5 w-3.5" />
                              Withdraw
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )
              })}
            </div>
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
