import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { motion } from 'framer-motion'
import {
  Briefcase, ChevronRight, Clock, MapPin, Pause, Play, Plus, Search, Star, Trash2, Pencil, Users, X, Bookmark, BookmarkCheck, Share2, AlertTriangle, FileText, CalendarClock, CheckSquare, Square, Eye,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Chip, CompanyChip, EmptyState, GAvatar, SectionHeader } from '@/components/ui-kit'
import { JobIllustration } from '@/components/illustrations'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'
import { useIsMobile } from '@/hooks/use-mobile'
import { MobileTabs, MobileStatusBadge } from '@/components/mobile'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ListSkeleton } from '@/components/ui/skeleton'
import { supabase } from '@/lib/supabase'
import { profileUrl } from '@/data/constants'
import { jobTemplates, type JobTemplate } from '@/data/jobTemplates'
import { logAndCheckActivity } from '@/lib/suspiciousActivity'

const STAGE_COLORS: Record<string, string> = {
  Applied: 'border-t-slate-400',
  Screened: 'border-t-sky-500',
  Review: 'border-t-[var(--logo)]',
  Offer: 'border-t-emerald-500',
}

const STAGES = ['Applied', 'Screened', 'Review', 'Offer'] as const

function nextStage(stage: string): string | null {
  const idx = STAGES.indexOf(stage as typeof STAGES[number])
  if (idx < 0 || idx >= STAGES.length - 1) return null
  return STAGES[idx + 1]
}

export function BrowseJobsView() {
  const { jobs, loading } = useApp()
  const { user } = useAuth()
  const [q, setQ] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [recruiterNames, setRecruiterNames] = useState<Record<string, string>>({})
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set())
  const loadedRef = useRef(false)

  useEffect(() => {
    const autoCloseExpired = async () => {
      const now = new Date()
      const expiredJobs = jobs.filter(j => j.recruiterId === user?.id && j.stage === 'Active' && j.expires_at && new Date(j.expires_at) < now)
      for (const job of expiredJobs) {
        const { error } = await supabase.from('jobs').update({ status: 'closed' }).eq('id', job.id)
        if (error) console.warn('Auto-close of expired job failed:', error.message)
      }
    }
    if (user && jobs.length > 0) autoCloseExpired()
  }, [jobs, user])

  useEffect(() => {
    const loadRecruiters = async () => {
      if (loadedRef.current) return
      loadedRef.current = true
      try {
        const { data } = await supabase
          .from('profiles_recruiter')
          .select('user_id, company_name')
        if (data) {
          const map: Record<string, string> = {}
          data.forEach((r: { user_id: string; company_name: string }) => { map[r.user_id] = r.company_name })
          setRecruiterNames(map)
        }
      } catch (err) {
        console.error('Failed to load recruiter names:', err)
        toast.error('Failed to load company data')
      }
    }
    loadRecruiters()
  }, [])

  useEffect(() => {
    if (!user) return
    const loadBookmarks = async () => {
      const { data, error } = await supabase
        .from('job_bookmarks')
        .select('job_id')
        .eq('user_id', user.id)
      if (error) {
        console.error('Failed to load job bookmarks:', error)
        return
      }
      if (data) setBookmarkedIds(new Set(data.map((b: { job_id: string }) => b.job_id)))
    }
    loadBookmarks()
  }, [user])

  useEffect(() => {
    if (!user) return
    void logAndCheckActivity('data_scraper', { source: 'browse_jobs' })
      .then(({ blocked }) => {
        if (blocked) toast.warning('Unusual browsing volume detected. Please slow down.')
      })
  }, [user])

  const toggleBookmark = async (jobId: string) => {
    if (!user) return
    const wasBookmarked = bookmarkedIds.has(jobId)
    const { error } = wasBookmarked
      ? await supabase.from('job_bookmarks').delete().eq('user_id', user.id).eq('job_id', jobId)
      : await supabase.from('job_bookmarks').insert({ user_id: user.id, job_id: jobId })
    if (error) {
      console.error('Failed to update job bookmark:', error)
      toast.error('Failed to update bookmark')
      return
    }
    setBookmarkedIds(prev => {
      const next = new Set(prev)
      if (wasBookmarked) next.delete(jobId)
      else next.add(jobId)
      return next
    })
    toast.success(wasBookmarked ? 'Bookmark removed' : 'Job bookmarked')
  }

  const shareJob = (e: React.MouseEvent, jobId: string) => {
    e.preventDefault()
    e.stopPropagation()
    const url = `${window.location.origin}/jobs/${jobId}`
    navigator.clipboard.writeText(url)
    toast.success('Link copied to clipboard')
  }

  const filtered = jobs
    .filter((j) => j.stage === 'Active')
    .filter((j) => {
      if (j.expires_at && new Date(j.expires_at) < new Date()) return false
      return true
    })
    .filter((j) => j.title.toLowerCase().includes(q.toLowerCase()) || j.location.toLowerCase().includes(q.toLowerCase()))
    .filter((j) => typeFilter === 'all' || j.type.toLowerCase() === typeFilter)

  if (loading) return <ListSkeleton count={4} />

  return (
    <div className="space-y-6">
      <SectionHeader title="Browse Jobs" subtitle="Discover open positions and request referrals from professionals" />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search jobs by title or location..." className="pl-9" />
        </div>
        <div className="flex flex-wrap gap-2">
          {['all', 'full-time', 'part-time', 'contract'].map((t) => (
            <Button key={t} size="sm" variant={typeFilter === t ? 'default' : 'outline'} className="rounded-full text-xs capitalize" onClick={() => setTypeFilter(t)}>
              {t === 'all' ? 'All' : t}
            </Button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          illustration={<JobIllustration />}
          title={q || typeFilter !== 'all' ? "No jobs match your search" : "No active jobs yet"}
          description={q || typeFilter !== 'all'
            ? "Try adjusting your search terms or clearing the filters to see more results."
            : "There are no active job postings right now. Check back later or browse professionals to build your pipeline."}
          primaryCtaLabel={q || typeFilter !== 'all' ? "Clear filters" : undefined}
          onPrimaryCtaClick={q || typeFilter !== 'all' ? () => { setQ(''); setTypeFilter('all') } : undefined}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((j, i) => (
            <motion.div key={j.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <Link to={`/jobs/${j.id}`} className="block">
                <Card className="h-full transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
                  <CardContent className="flex flex-col p-5">
                    <div className="flex items-start gap-3">
                      {j.recruiterId ? (
                        <div onClick={(e) => e.preventDefault()}>
                          <Link to={profileUrl('recruiter', j.recruiterId ?? '', j.recruiterSlug)}>
                            <CompanyChip name={recruiterNames[j.recruiterId ?? ''] ?? 'Co'} className="h-10 w-10 rounded-xl text-xs hover:ring-2 hover:ring-primary/30 transition-all" />
                          </Link>
                        </div>
                      ) : (
                        <CompanyChip name={recruiterNames[j.recruiterId ?? ''] ?? 'Co'} className="h-10 w-10 rounded-xl text-xs" />
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold group-hover:text-primary transition-colors">{j.title}</h3>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {j.location}</span>
                          <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {j.type}</span>
                          {j.salary && <span>{j.salary}</span>}
                          <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {j.postedDaysAgo}d ago</span>
                        </div>
                      </div>
                      <Badge variant="outline" className="border-emerald-500/25 bg-emerald-500/10 text-emerald-500 text-xs">Active</Badge>
                      {j.expires_at && (() => {
                        const daysLeft = Math.ceil((new Date(j.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                        if (daysLeft <= 7 && daysLeft > 0) {
                          return (
                            <Badge variant="outline" className="border-amber-500/25 bg-amber-500/10 text-amber-500 text-xs gap-1">
                              <AlertTriangle className="h-2.5 w-2.5" /> Expiring in {daysLeft}d
                            </Badge>
                          )
                        }
                        return null
                      })()}
                    </div>
                    {j.expires_at && (() => {
                      const deadline = new Date(j.expires_at)
                      const daysLeft = Math.ceil((deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                      if (daysLeft > 0 && daysLeft <= 14) {
                        return (
                          <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                            <CalendarClock className="h-3 w-3" />
                            Deadline: {deadline.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </div>
                        )
                      }
                      return null
                    })()}
                    <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {j.applicants} applicants</span>
                      <span className="flex items-center gap-1 text-primary"><Star className="h-3.5 w-3.5" /> {j.referrals} referrals</span>
                    </div>
                    <div className="mt-auto flex gap-2 pt-4">
                      <div className="flex-1">
                        <Button size="sm" className="w-full rounded-full bg-primary text-xs shadow-sm hover:shadow-md transition-all duration-200">
                          View Details
                        </Button>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-full px-3"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleBookmark(j.id) }}
                      >
                        {bookmarkedIds.has(j.id) ? <BookmarkCheck className="h-3.5 w-3.5 text-primary fill-primary" /> : <Bookmark className="h-3.5 w-3.5" />}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-full px-3"
                        onClick={(e) => shareJob(e, j.id)}
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function RecruiterJobs() {
  const { role } = useApp()

  if (role === 'student' || role === 'professional') {
    return <BrowseJobsView />
  }

  return <RecruiterJobsManager />
}

function ApplicationsPanel({ jobs, user }: { jobs: { id: string; title: string }[]; user: { id: string } | null }) {
  const [selectedJobId, setSelectedJobId] = useState<string>('')
  const [applications, setApplications] = useState<Array<{ id: string; candidate_id: string; status: string; submitted_at: string; cover_letter: string | null; profiles_job_seeker?: { full_name: string; email: string } }>>([])
  const [loading, setLoading] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [selectedAppIds, setSelectedAppIds] = useState<Set<string>>(new Set())
  const [bulkConfirmAction, setBulkConfirmAction] = useState<'shortlist' | 'reject' | 'export' | null>(null)

  useEffect(() => {
    if (!selectedJobId) { setApplications([]); return }
    setLoading(true)
    setSelectedAppIds(new Set())
    import('@/lib/v2/applications').then(({ getJobApplications }) =>
      getJobApplications(selectedJobId).then((apps) => { setApplications(apps) })
    ).catch(() => toast.error('Failed to load applications'))
      .finally(() => setLoading(false))
  }, [selectedJobId])

  const handleStatusUpdate = async (appId: string, newStatus: string) => {
    if (!user) return
    setUpdatingId(appId)
    try {
      const { updateApplicationStatus } = await import('@/lib/v2/applications')
      await updateApplicationStatus(appId, newStatus as 'shortlisted' | 'rejected' | 'interview' | 'offered', user.id)
      setApplications((prev) => prev.map((a) => a.id === appId ? { ...a, status: newStatus } : a))
      toast.success(`Application ${newStatus}`)
    } catch {
      toast.error('Failed to update status')
    } finally {
      setUpdatingId(null)
    }
  }

  const toggleSelectApp = (appId: string) => {
    setSelectedAppIds((prev) => {
      const next = new Set(prev)
      if (next.has(appId)) next.delete(appId)
      else next.add(appId)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectedAppIds.size === applications.length) {
      setSelectedAppIds(new Set())
    } else {
      setSelectedAppIds(new Set(applications.map((a) => a.id)))
    }
  }

  const handleBulkAction = async () => {
    if (!bulkConfirmAction || !user) return
    const ids = Array.from(selectedAppIds)

    if (bulkConfirmAction === 'export') {
      const selected = applications.filter((a) => selectedAppIds.has(a.id))
      const headers = ['Candidate Name', 'Email', 'Status', 'Applied Date', 'Cover Letter']
      const escape = (v: string) => `"${v.replace(/"/g, '""')}"`
      const rows = [headers.join(',')]
      for (const a of selected) {
        rows.push([
          escape(a.profiles_job_seeker?.full_name ?? 'Unknown'),
          escape(a.profiles_job_seeker?.email ?? ''),
          escape(a.status),
          escape(new Date(a.submitted_at).toLocaleDateString()),
          escape(a.cover_letter ?? ''),
        ].join(','))
      }
      const csv = rows.join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `applications-${selectedJobId}-${new Date().toISOString().split('T')[0]}.csv`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      toast.success(`Exported ${ids.length} application${ids.length > 1 ? 's' : ''}`)
    } else {
      const newStatus = bulkConfirmAction === 'shortlist' ? 'shortlisted' : 'rejected'
      try {
        const { supabase } = await import('@/lib/supabase')
        const { error } = await supabase.from('applications').update({ status: newStatus }).in('id', ids)
        if (error) throw error
        setApplications((prev) => prev.map((a) => selectedAppIds.has(a.id) ? { ...a, status: newStatus } : a))
        toast.success(`${ids.length} application${ids.length > 1 ? 's' : ''} ${newStatus}`)
      } catch {
        toast.error('Failed to perform bulk action')
      }
    }

    setSelectedAppIds(new Set())
    setBulkConfirmAction(null)
  }

  const statusColor = (s: string) => {
    switch (s) {
      case 'submitted': return 'bg-blue-500/10 text-blue-600 border-blue-500/25'
      case 'screening': return 'bg-amber-500/10 text-amber-600 border-amber-500/25'
      case 'shortlisted': return 'bg-emerald-500/10 text-emerald-600 border-emerald-500/25'
      case 'interview': return 'bg-purple-500/10 text-purple-600 border-purple-500/25'
      case 'offered': return 'bg-primary/10 text-primary border-primary/25'
      case 'rejected': return 'bg-rose-500/10 text-rose-600 border-rose-500/25'
      case 'withdrawn': return 'bg-muted text-muted-foreground'
      default: return ''
    }
  }

  const allSelected = applications.length > 0 && selectedAppIds.size === applications.length

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <select
          value={selectedJobId}
          onChange={(e) => setSelectedJobId(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="">Select a job…</option>
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
        </select>
        {selectedJobId && <span className="text-xs text-muted-foreground">{applications.length} application{applications.length !== 1 ? 's' : ''}</span>}
      </div>

      {!selectedJobId ? (
        <div className="rounded-xl border border-dashed border-border py-12 text-center">
          <Eye className="mx-auto h-10 w-10 text-muted-foreground/40" />
          <p className="mt-3 text-sm text-muted-foreground">Select a job to view its applications</p>
        </div>
      ) : loading ? (
        <div className="space-y-3"><ListSkeleton count={3} /></div>
      ) : applications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-12 text-center">
          <Users className="mx-auto h-10 w-10 text-muted-foreground/40" />
          <p className="mt-3 text-sm text-muted-foreground">No applications yet for this job</p>
        </div>
      ) : (
        <>
          {selectedAppIds.size > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-primary/25 bg-primary/5 p-2.5">
              <span className="text-xs font-medium text-primary">{selectedAppIds.size} selected</span>
              <div className="ml-auto flex gap-1.5">
                <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => setBulkConfirmAction('shortlist')}>
                  <CheckSquare className="mr-1 h-3 w-3" /> Shortlist All
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-[11px] text-rose-600 border-rose-500/30" onClick={() => setBulkConfirmAction('reject')}>
                  <Trash2 className="mr-1 h-3 w-3" /> Reject All
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => setBulkConfirmAction('export')}>
                  <FileText className="mr-1 h-3 w-3" /> Export
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center gap-3 px-1">
              <button onClick={toggleSelectAll} className="shrink-0 text-muted-foreground hover:text-foreground transition-colors">
                {allSelected ? <CheckSquare className="h-4 w-4 text-primary" /> : <Square className="h-4 w-4" />}
              </button>
              <span className="text-xs text-muted-foreground">{allSelected ? 'Deselect all' : 'Select all'}</span>
            </div>
            {applications.map((app) => (
              <Card key={app.id} className={cn('transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm', selectedAppIds.has(app.id) && 'border-primary/30 bg-primary/[0.02]')}>
                <CardContent className="flex items-center gap-4 p-4">
                  <button onClick={() => toggleSelectApp(app.id)} className="shrink-0 text-muted-foreground hover:text-foreground transition-colors">
                    {selectedAppIds.has(app.id) ? <CheckSquare className="h-4 w-4 text-primary" /> : <Square className="h-4 w-4" />}
                  </button>
                  <GAvatar
                    name={app.profiles_job_seeker?.full_name ?? 'Candidate'}
                    color="#3B5FE5"
                    className="h-10 w-10 shrink-0 text-xs"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold">{app.profiles_job_seeker?.full_name ?? 'Unknown'}</span>
                      <Badge className={cn('text-xs', statusColor(app.status))}>{app.status}</Badge>
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {app.profiles_job_seeker?.email} · Applied {new Date(app.submitted_at).toLocaleDateString()}
                    </div>
                    {app.cover_letter && <p className="mt-1.5 text-xs text-muted-foreground line-clamp-1">{app.cover_letter}</p>}
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    {app.status === 'submitted' && (
                      <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={updatingId === app.id} onClick={() => handleStatusUpdate(app.id, 'shortlisted')}>
                        Shortlist
                      </Button>
                    )}
                    {app.status === 'shortlisted' && (
                      <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={updatingId === app.id} onClick={() => handleStatusUpdate(app.id, 'interview')}>
                        Interview
                      </Button>
                    )}
                    {app.status === 'interview' && (
                      <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={updatingId === app.id} onClick={() => handleStatusUpdate(app.id, 'offered')}>
                        Offer
                      </Button>
                    )}
                    {!['rejected', 'withdrawn', 'offered'].includes(app.status) && (
                      <Button size="sm" variant="outline" className="h-7 text-[11px] text-rose-600 border-rose-500/30 hover:bg-rose-500/10" disabled={updatingId === app.id} onClick={() => handleStatusUpdate(app.id, 'rejected')}>
                        Reject
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      <ConfirmDialog
        open={bulkConfirmAction !== null && bulkConfirmAction !== 'export'}
        onOpenChange={(open) => { if (!open) setBulkConfirmAction(null) }}
        title={bulkConfirmAction === 'shortlist' ? 'Shortlist selected applications' : 'Reject selected applications'}
        description={`This will ${bulkConfirmAction === 'shortlist' ? 'shortlist' : 'reject'} ${selectedAppIds.size} application${selectedAppIds.size > 1 ? 's' : ''}. ${bulkConfirmAction === 'reject' ? 'This action cannot be undone.' : ''}`}
        confirmLabel={bulkConfirmAction === 'shortlist' ? 'Shortlist All' : 'Reject All'}
        onConfirm={handleBulkAction}
      />
    </div>
  )
}

function RecruiterJobsManager() {
  const { jobs, setJobs, candidates, updateJob, professionals, loading } = useApp()
  const { user } = useAuth()
  const [recruiterCompany, setRecruiterCompany] = useState({ name: '', tagline: '', industry: '', size: '', website: '', founded: 0, locations: [] as string[], description: '', benefits: [] as string[], hiringStats: { timeToHire: 0, offerAccept: 0, referralShare: 0, activeJobs: jobs.filter((j) => j.stage === 'Active').length }, responseRate: 0, verified: false })
  const profileLoadedRef = useRef(false)
  const isMobile = useIsMobile()
  const [mobileTab, setMobileTab] = useState('postings')
  const [mobileAppJobId, setMobileAppJobId] = useState('')
  const [mobileApps, setMobileApps] = useState<Array<{ id: string; status: string; submitted_at: string; cover_letter: string | null; profiles_job_seeker?: { full_name: string; email: string } }>>([])
  const [mobileAppsLoading, setMobileAppsLoading] = useState(false)

  useEffect(() => {
    const loadCompany = async () => {
      if (!user) return
      if (profileLoadedRef.current) return
      profileLoadedRef.current = true
      try {
        const { data } = await supabase
          .from('profiles_recruiter')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle()
        if (data) {
          setRecruiterCompany((prev) => ({
            ...prev,
            name: data.company_name ?? data.company ?? prev.name,
            tagline: data.company_tagline ?? prev.tagline,
            industry: data.industry ?? data.hiring_department ?? prev.industry,
            size: data.company_size ?? prev.size,
            website: data.company_website ?? prev.website,
            founded: data.founded ?? prev.founded,
            locations: data.locations ?? prev.locations,
            benefits: data.benefits ?? prev.benefits,
            hiringStats: {
              timeToHire: data.time_to_hire ?? 0,
              offerAccept: data.offer_accept_rate ?? 0,
              referralShare: data.referral_share ?? 0,
              activeJobs: jobs.filter((j) => j.stage === 'Active').length,
            },
          }))
        }
      } catch (err) {
        console.error('Failed to load company profile:', err)
        toast.error('Could not load company profile')
      }
    }
    loadCompany()
  }, [user])

  useEffect(() => {
    if (!mobileAppJobId) { setMobileApps([]); return }
    setMobileAppsLoading(true)
    import('@/lib/v2/applications').then(({ getJobApplications }) =>
      getJobApplications(mobileAppJobId).then((apps) => { setMobileApps(apps) })
    ).catch(() => {})
      .finally(() => setMobileAppsLoading(false))
  }, [mobileAppJobId])

  const [q, setQ] = useState('')
  const [candidateStages, setCandidateStages] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    candidates.forEach((c) => { map[c.id] = c.stage })
    return map
  })

  useEffect(() => {
    setCandidateStages((prev) => {
      const next = { ...prev }
      candidates.forEach((c) => { if (!(c.id in next)) next[c.id] = c.stage })
      return next
    })
  }, [candidates])

  const [editingJobId, setEditingJobId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editSalary, setEditSalary] = useState('')
  const [editLocation, setEditLocation] = useState('')
  const [editDeadline, setEditDeadline] = useState('')
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [pauseTargetId, setPauseTargetId] = useState<string | null>(null)
  const [addingToStage, setAddingToStage] = useState<string | null>(null)
  const [addCandidateQuery, setAddCandidateQuery] = useState('')
  const [extraCandidates, setExtraCandidates] = useState<typeof candidates>([])
  const [mobileStage, setMobileStage] = useState<string>(STAGES[0])
  const [showTemplateMenu, setShowTemplateMenu] = useState(false)
  const templateMenuRef = useRef<HTMLDivElement>(null)
  const [selectedJobIds, setSelectedJobIds] = useState<Set<string>>(new Set())
  const [bulkAction, setBulkAction] = useState<'pause' | 'close' | null>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (templateMenuRef.current && !templateMenuRef.current.contains(e.target as Node)) {
        setShowTemplateMenu(false)
      }
    }
    if (showTemplateMenu) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showTemplateMenu])

  const allCandidates = [...candidates, ...extraCandidates]

  const advanceCandidate = (candidateId: string) => {
    const currentStage = candidateStages[candidateId] || 'Applied'
    const next = nextStage(currentStage)
    if (!next) {
      toast(`${allCandidates.find((c) => c.id === candidateId)?.name} is already at Offer stage`)
      return
    }
    setCandidateStages((prev) => ({ ...prev, [candidateId]: next }))
    toast(`${allCandidates.find((c) => c.id === candidateId)?.name} moved to ${next}`)
  }

  const addCandidateToStage = (pro: typeof professionals[number], stage: string) => {
    const id = pro.id
    if (candidateStages[id]) {
      toast(`${pro.name} is already in the pipeline (${candidateStages[id]})`)
      return
    }
    setCandidateStages((prev) => ({ ...prev, [id]: stage }))
    setExtraCandidates((prev) => [...prev, {
      id: pro.id,
      name: pro.name,
      role: pro.designation || 'Professional',
      company: pro.company || '',
      stage,
      rating: 0,
      source: 'Manual',
      gradient: pro.gradient || 'from-[var(--logo)] to-[var(--logo-fallback)]',
      skills: pro.skills || [],
      location: pro.location || '',
      exp: pro.yearsExp || 0,
      profileRole: 'professional',
    }])
    setAddingToStage(null)
    setAddCandidateQuery('')
    toast(`${pro.name} added to ${stage}`)
  }

  const startEdit = (jobId: string) => {
    const job = jobs.find((j) => j.id === jobId)
    if (!job) return
    setEditingJobId(jobId)
    setEditTitle(job.title)
    setEditSalary(job.salary)
    setEditLocation(job.location)
    setEditDeadline(job.expires_at ? job.expires_at.split('T')[0] : '')
  }

  const saveEdit = () => {
    if (!editingJobId) return
    updateJob(editingJobId, {
      title: editTitle,
      salary: editSalary,
      location: editLocation,
      expires_at: editDeadline ? new Date(editDeadline).toISOString() : undefined,
    })
    toast.success('Job updated')
    setEditingJobId(null)
  }

  const cancelEdit = () => {
    setEditingJobId(null)
  }

  const handleDelete = async () => {
    if (!deleteTargetId) return
    const id = deleteTargetId
    setDeleteTargetId(null)
    if (await updateJob(id, { stage: 'Closed' }, { silent: true })) toast.success('Job closed')
    else toast.error('Couldn’t close the job. Try again.')
  }

  const handlePauseResume = async (jobId: string) => {
    const job = jobs.find((j) => j.id === jobId)
    if (!job) return
    const newStage = job.stage === 'Active' ? 'Paused' : 'Active'
    if (!(await updateJob(jobId, { stage: newStage }))) return
    if (job.stage === 'Draft') toast.success('Job published')
    else if (job.stage === 'Closed') toast.success('Job reopened')
    else toast.success(`Job ${newStage === 'Paused' ? 'paused' : 'resumed'}`)
  }

  const toggleSelectJob = (jobId: string) => {
    setSelectedJobIds(prev => {
      const next = new Set(prev)
      if (next.has(jobId)) next.delete(jobId)
      else next.add(jobId)
      return next
    })
  }

  const handleBulkAction = async () => {
    if (!bulkAction || selectedJobIds.size === 0) return
    const stage = bulkAction === 'pause' ? 'Paused' : 'Closed'
    const results = await Promise.all([...selectedJobIds].map((id) => updateJob(id, { stage }, { silent: true })))
    const done = results.filter(Boolean).length
    const failed = results.length - done
    if (done > 0) toast.success(`${done} job${done > 1 ? 's' : ''} ${bulkAction === 'pause' ? 'paused' : 'closed'}`)
    if (failed > 0) toast.error(`${failed} job${failed > 1 ? 's' : ''} couldn’t be updated. Try again.`)
    setSelectedJobIds(new Set())
    setBulkAction(null)
  }

  const handlePostJob = async (template?: JobTemplate) => {
    try {
      const { data, error } = await supabase.from('jobs').insert({
        recruiter_id: user?.id,
        title: template?.title ?? 'New Job Posting',
        department: template?.department ?? 'Engineering',
        location: 'Remote',
        type: 'Full-time',
        status: 'draft',
        description: template?.description ?? '',
      }).select('*').single()
      if (error) throw error
      if (data) {
        const newJob = {
          id: data.id,
          title: data.title,
          department: data.department ?? '',
          location: data.location ?? '',
          type: data.type ?? 'Full-time',
          salary: data.salary_range ?? '',
          applicants: data.applicants ?? 0,
          referrals: data.referrals ?? 0,
          stage: (data.status === 'active' ? 'Active' : data.status === 'paused' ? 'Paused' : data.status === 'closed' ? 'Closed' : 'Draft') as 'Active' | 'Paused' | 'Draft' | 'Closed',
          postedDaysAgo: 0,
          pipeline: [],
          recruiterId: data.recruiter_id,
        }
        setJobs((prev) => [newJob, ...prev])
        toast.success(template ? `Job draft created from "${template.title}" template` : 'Job draft created! Edit it to add details.')
      }
    } catch (err) {
      console.error('Failed to create job:', err)
      toast.error('Failed to create job. Please try again.')
    }
  }

  if (loading) return <ListSkeleton count={4} />

  if (isMobile) {
    return (
      <div className="bg-background">
        <div className="flex justify-end pt-3">
          <Button size="icon" className="h-11 w-11 rounded-full" onClick={() => handlePostJob()}>
            <Plus className="h-5 w-5" />
          </Button>
        </div>

        <MobileTabs
          tabs={[
            { key: 'postings', label: 'Postings' },
            { key: 'pipeline', label: 'Pipeline' },
            { key: 'applications', label: 'Applications' },
          ]}
          activeKey={mobileTab}
          onChange={setMobileTab}
          className="sticky top-0 z-20 border-b border-border/60 bg-background"
        />

        {mobileTab === 'postings' && (
          <div className="py-4 space-y-3">
            {jobs.filter((j) => {
              if (j.expires_at && new Date(j.expires_at) < new Date()) return false
              return j.title.toLowerCase().includes(q.toLowerCase())
            }).length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border py-12 text-center">
                <Briefcase className="mx-auto h-10 w-10 text-muted-foreground/40" />
                <p className="mt-3 text-sm text-muted-foreground">No job postings yet</p>
                <Button className="mt-4 rounded-full min-h-11" onClick={() => handlePostJob()}>
                  <Plus className="mr-1.5 h-4 w-4" /> Post a job
                </Button>
              </div>
            ) : (
              jobs.filter((j) => {
                if (j.expires_at && new Date(j.expires_at) < new Date()) return false
                return j.title.toLowerCase().includes(q.toLowerCase())
              }).map((j) => (
                <Link key={j.id} to={`/jobs/${j.id}`} className="block">
                  <div className="rounded-2xl border border-border/60 bg-card p-4 active:bg-muted/50 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold truncate">{j.title}</h3>
                          <Badge variant="outline" className={cn(
                            'shrink-0 text-xs',
                            j.stage === 'Active' && 'border-emerald-500/25 bg-emerald-500/10 text-emerald-500',
                            j.stage === 'Paused' && 'border-amber-500/25 bg-amber-500/10 text-amber-500',
                            j.stage === 'Draft' && 'text-muted-foreground',
                          )}>{j.stage}</Badge>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {j.location}</span>
                          <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {j.applicants} applicants</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-9 flex-1 text-xs min-h-11"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); handlePauseResume(j.id) }}
                      >
                        {j.stage === 'Active' ? <Pause className="mr-1 h-3.5 w-3.5 text-amber-500" /> : <Play className="mr-1 h-3.5 w-3.5 text-emerald-500" />}
                        {j.stage === 'Active' ? 'Pause' : j.stage === 'Closed' ? 'Reopen' : 'Resume'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-9 flex-1 text-xs text-destructive min-h-11"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setDeleteTargetId(j.id) }}
                      >
                        <X className="mr-1 h-3.5 w-3.5" /> Close
                      </Button>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        )}

        {mobileTab === 'pipeline' && (
          <div className="py-4">
            <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
              {STAGES.map((stage) => {
                const cands = allCandidates.filter((c) => candidateStages[c.id] === stage)
                return (
                  <button
                    key={stage}
                    onClick={() => setMobileStage(stage)}
                    className={cn(
                      'flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium transition-colors min-h-11',
                      mobileStage === stage
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {stage}
                    <Badge variant="outline" className={cn('ml-0.5 h-5 min-w-[20px] justify-center text-xs', mobileStage === stage && 'border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground')}>
                      {cands.length}
                    </Badge>
                  </button>
                )
              })}
            </div>

            {(() => {
              const stage = mobileStage
              const cands = allCandidates.filter((c) => candidateStages[c.id] === stage)
              const isAdding = addingToStage === stage
              const query = addCandidateQuery.toLowerCase()
              const pool = professionals.filter((p) => {
                if (candidateStages[p.id]) return false
                if (query && !p.name.toLowerCase().includes(query) && !p.company.toLowerCase().includes(query)) return false
                return true
              })
              return (
                <div className="rounded-2xl border border-border/60 bg-card p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{stage} · {cands.length}</span>
                    <Button variant="ghost" size="sm" className="h-11 w-11 p-0 text-primary" onClick={() => { setAddingToStage(isAdding ? null : stage); setAddCandidateQuery('') }}>
                      {isAdding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    </Button>
                  </div>
                  {isAdding && (
                    <div className="mb-3 space-y-2">
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input value={addCandidateQuery} onChange={(e) => setAddCandidateQuery(e.target.value)} placeholder="Search..." className="h-11 pl-8 text-sm" autoFocus />
                      </div>
                      <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-border bg-background p-2">
                        {pool.length === 0 && <p className="py-3 text-center text-xs text-muted-foreground">No candidates available</p>}
                        {pool.slice(0, 8).map((p) => (
                          <button key={p.id} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left hover:bg-muted/50 transition-colors min-h-11" onClick={() => addCandidateToStage(p, stage)}>
                            <GAvatar name={p.name} color={p.gradient} className="h-8 w-8 text-[10px]" />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-semibold">{p.name}</div>
                              <div className="truncate text-xs text-muted-foreground">{p.designation} · {p.company}</div>
                            </div>
                            <Plus className="h-4 w-4 shrink-0 text-primary" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {cands.length === 0 && !isAdding ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">No candidates in this stage</p>
                  ) : (
                    <div className="space-y-2">
                      {cands.map((c) => {
                        const next = nextStage(stage)
                        return (
                          <div key={c.id} className="flex items-center gap-2.5 rounded-xl border border-border bg-background p-3 min-h-11">
                            <GAvatar name={c.name} color={c.gradient} className="h-9 w-9 text-xs" />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-semibold">{c.name}</div>
                              <div className="truncate text-xs text-muted-foreground">{c.role} · {c.company}</div>
                            </div>
                            {next && (
                              <Button variant="ghost" size="sm" className="h-9 shrink-0 text-xs text-primary min-h-11" onClick={() => advanceCandidate(c.id)}>
                                Move to {next}
                              </Button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })()}
          </div>
        )}

        {mobileTab === 'applications' && (
          <div className="py-4 space-y-3">
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Select job</span>
              <select
                value={mobileAppJobId}
                onChange={(e) => setMobileAppJobId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm min-h-11"
              >
                <option value="">Choose a job...</option>
                {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
              </select>
            </div>

            {!mobileAppJobId ? (
              <div className="rounded-2xl border border-dashed border-border py-12 text-center">
                <Eye className="mx-auto h-10 w-10 text-muted-foreground/40" />
                <p className="mt-3 text-sm text-muted-foreground">Select a job to view applications</p>
              </div>
            ) : mobileAppsLoading ? (
              <div className="space-y-3"><ListSkeleton count={3} /></div>
            ) : mobileApps.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border py-12 text-center">
                <Users className="mx-auto h-10 w-10 text-muted-foreground/40" />
                <p className="mt-3 text-sm text-muted-foreground">No applications yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-1">{mobileApps.length} application{mobileApps.length !== 1 ? 's' : ''}</p>
                {mobileApps.map((app) => (
                  <div key={app.id} className="rounded-2xl border border-border/60 bg-card p-4">
                    <div className="flex items-center gap-3">
                      <GAvatar
                        name={app.profiles_job_seeker?.full_name ?? 'Candidate'}
                        color="#3B5FE5"
                        className="h-10 w-10 shrink-0 text-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold truncate">{app.profiles_job_seeker?.full_name ?? 'Unknown'}</span>
                          {(['submitted', 'screening', 'shortlisted', 'accepted', 'rejected', 'withdrawn'] as string[]).includes(app.status) ? (
                            <MobileStatusBadge status={app.status as 'submitted' | 'screening' | 'shortlisted' | 'accepted' | 'rejected' | 'withdrawn'} className="shrink-0" />
                          ) : (
                            <Badge variant="outline" className="shrink-0 text-xs">{app.status}</Badge>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          Applied {new Date(app.submitted_at).toLocaleDateString()}
                        </div>
                        {app.cover_letter && <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2">{app.cover_letter}</p>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <ConfirmDialog
          open={deleteTargetId !== null}
          onOpenChange={(open) => { if (!open) setDeleteTargetId(null) }}
          title="Close job posting"
          description="Candidates stop seeing it and can't apply. You can reopen it later."
          confirmLabel="Close job"
          onConfirm={handleDelete}
        />

        <ConfirmDialog
          open={pauseTargetId !== null}
          onOpenChange={(open) => { if (!open) setPauseTargetId(null) }}
          title="Pause job posting"
          description="This will pause the job posting."
          confirmLabel="Pause"
          variant="default"
          onConfirm={() => {
            if (pauseTargetId) handlePauseResume(pauseTargetId)
            setPauseTargetId(null)
          }}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <SectionHeader title="Jobs & pipeline" subtitle="Manage postings and move candidates through the funnel" />
        <div className="flex gap-2 relative" ref={templateMenuRef}>
          <div className="relative">
            <Button variant="outline" className="rounded-full" onClick={() => setShowTemplateMenu(!showTemplateMenu)}>
              <FileText className="mr-1.5 h-4 w-4" /> Use Template
            </Button>
            {showTemplateMenu && (
              <div className="absolute right-0 top-full z-50 mt-1 w-64 rounded-xl border border-border bg-background p-1.5 shadow-lg">
                {jobTemplates.map((t) => (
                  <button
                    key={t.title}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted transition-colors"
                    onClick={() => { handlePostJob(t); setShowTemplateMenu(false) }}
                  >
                    <Briefcase className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <div>
                      <div className="font-medium">{t.title}</div>
                      <div className="text-xs text-muted-foreground">{t.department}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Button className="rounded-full bg-primary " onClick={() => handlePostJob()}><Plus className="mr-1.5 h-4 w-4" /> Post a job</Button>
        </div>
      </div>

      <Tabs defaultValue="jobs">
        <TabsList>
          <TabsTrigger value="jobs"><Briefcase className="mr-1.5 h-4 w-4" /> Job postings</TabsTrigger>
          <TabsTrigger value="pipeline"><Users className="mr-1.5 h-4 w-4" /> Pipeline board</TabsTrigger>
          <TabsTrigger value="applications"><Eye className="mr-1.5 h-4 w-4" /> Applications</TabsTrigger>
        </TabsList>

        {/* ── Jobs list ── */}
        <TabsContent value="jobs" className="mt-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search jobs…" className="pl-9" />
            </div>
            {selectedJobIds.size > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">{selectedJobIds.size} selected</span>
                <Button size="sm" variant="outline" onClick={() => setBulkAction('pause')}>
                  <Pause className="mr-1 h-3.5 w-3.5" /> Pause
                </Button>
                <Button size="sm" variant="outline" onClick={() => setBulkAction('close')}>
                  <CheckSquare className="mr-1 h-3.5 w-3.5" /> Close
                </Button>
              </div>
            )}
          </div>
          {jobs.length === 0 ? (
            <EmptyState
              illustration={<JobIllustration />}
              title="No jobs posted yet"
              description="Publish your first open position to start receiving referrals and building your candidate pipeline."
              primaryCtaLabel="Post your first job"
              onPrimaryCtaClick={handlePostJob}
            />
          ) : jobs.filter((j) => {
            if (j.expires_at && new Date(j.expires_at) < new Date()) return false
            return j.title.toLowerCase().includes(q.toLowerCase())
          }).length === 0 ? (
            <EmptyState
              illustration={<JobIllustration />}
              title={q ? "No jobs match your search" : "No active jobs yet"}
              description={q ? "Try adjusting your search terms to find the job posting you're looking for." : "Publish your first open position to start receiving referrals and building your candidate pipeline."}
              primaryCtaLabel={q ? "Clear search" : "Post your first job"}
              onPrimaryCtaClick={q ? () => setQ('') : handlePostJob}
            />
          ) : (
            jobs.filter((j) => {
              if (j.expires_at && new Date(j.expires_at) < new Date()) return false
              return j.title.toLowerCase().includes(q.toLowerCase())
            }).map((j, i) => (
              <motion.div key={j.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Card className="transition-colors hover:border-primary/20">
                <CardContent className="p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => toggleSelectJob(j.id)}
                        aria-label={`Select job ${j.title}`}
                        aria-pressed={selectedJobIds.has(j.id)}
                        title={selectedJobIds.has(j.id) ? 'Deselect job' : 'Select job'}
                        className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {selectedJobIds.has(j.id)
                          ? <CheckSquare className="h-4 w-4 text-primary" />
                          : <Square className="h-4 w-4" />
                        }
                      </button>
                      <CompanyChip name={recruiterCompany.name} className="h-11 w-11 rounded-xl text-xs" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {editingJobId === j.id ? (
                          <Input
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="h-7 w-full max-w-xs text-sm font-semibold"
                          />
                        ) : (
                          <span className="font-semibold">{j.title}</span>
                        )}
                        <Badge variant="outline" className={cn(
                          j.stage === 'Active' && 'border-emerald-500/25 bg-emerald-500/10 text-emerald-500',
                          j.stage === 'Paused' && 'border-amber-500/25 bg-amber-500/10 text-amber-500',
                          j.stage === 'Draft' && 'text-muted-foreground',
                        )}>{j.stage}</Badge>
                        {j.expires_at && (() => {
                          const daysLeft = Math.ceil((new Date(j.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                          if (daysLeft <= 7 && daysLeft > 0) {
                            return (
                              <Badge variant="outline" className="border-amber-500/25 bg-amber-500/10 text-amber-500 text-xs gap-1">
                                <AlertTriangle className="h-2.5 w-2.5" /> Expiring in {daysLeft}d
                              </Badge>
                            )
                          }
                          return null
                        })()}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {editingJobId === j.id ? (
                          <>
                            <Input
                              value={editLocation}
                              onChange={(e) => setEditLocation(e.target.value)}
                              className="h-6 w-40 text-xs"
                            />
                            <Input
                              value={editSalary}
                              onChange={(e) => setEditSalary(e.target.value)}
                              className="h-6 w-40 text-xs"
                            />
                            <div className="flex items-center gap-1">
                              <CalendarClock className="h-3 w-3 text-muted-foreground" />
                              <input
                                type="date"
                                value={editDeadline}
                                onChange={(e) => setEditDeadline(e.target.value)}
                                className="h-6 w-36 rounded border border-border bg-background px-1.5 text-xs"
                              />
                            </div>
                          </>
                        ) : (
                          <>
                            <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {j.location}</span>
                            <span>{j.type}</span><span>{j.salary}</span>
                          </>
                        )}
                        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> posted {j.postedDaysAgo}d ago</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="text-center"><div className="text-lg font-bold">{j.applicants}</div><div className="text-[11px] text-muted-foreground">applicants</div></div>
                      <div className="text-center"><div className="text-lg font-bold text-primary">{j.referrals}</div><div className="text-[11px] text-muted-foreground">referrals</div></div>
                      <div className="flex items-center gap-1">
                        {editingJobId === j.id ? (
                          <>
                            <Button variant="ghost" size="sm" onClick={saveEdit} className="text-emerald-600">Save</Button>
                            <Button variant="ghost" size="sm" onClick={cancelEdit}>Cancel</Button>
                          </>
                        ) : (
                          <>
                            <Button variant="ghost" size="icon" onClick={() => startEdit(j.id)} title="Edit job" aria-label={`Edit job ${j.title}`}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            {j.stage === 'Draft' && (
                              <Button variant="ghost" size="icon" onClick={() => handlePauseResume(j.id)} title="Publish job" aria-label="Publish job">
                                <Play className="h-4 w-4 text-emerald-500" />
                              </Button>
                            )}
                            {j.stage === 'Active' && (
                              <Button variant="ghost" size="icon" onClick={() => setPauseTargetId(j.id)} title="Pause job" aria-label={`Pause job ${j.title}`}>
                                <Pause className="h-4 w-4 text-amber-500" />
                              </Button>
                            )}
                            {(j.stage === 'Paused' || j.stage === 'Closed') && (
                              <Button variant="ghost" size="icon" onClick={() => handlePauseResume(j.id)} title={j.stage === 'Closed' ? 'Reopen job' : 'Resume job'} aria-label={`${j.stage === 'Closed' ? 'Reopen' : 'Resume'} job ${j.title}`}>
                                <Play className="h-4 w-4 text-emerald-500" />
                              </Button>
                            )}
                            {j.stage !== 'Closed' && (
                              <Button variant="ghost" size="icon" onClick={() => setDeleteTargetId(j.id)} title="Close job" aria-label={`Close job ${j.title}`}>
                                <X className="h-4 w-4 text-destructive" />
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                    {j.pipeline.map((s) => (
                      <div key={s.stage} className="flex-1">
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>{s.stage}</span><span className="font-semibold text-foreground">{s.count}</span>
                        </div>
                        <Progress value={j.pipeline[0]?.count > 0 ? (s.count / j.pipeline[0].count) * 100 : 0} className="mt-1 h-1.5" />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )))}
        </TabsContent>

        {/* ── Pipeline kanban ── */}
        <TabsContent value="pipeline" className="mt-5">
          {/* Mobile: stage selector tabs */}
          <div className="mb-4 md:hidden">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {STAGES.map((stage) => {
                const cands = allCandidates.filter((c) => candidateStages[c.id] === stage)
                return (
                  <button
                    key={stage}
                    onClick={() => setMobileStage(stage)}
                    className={cn(
                      'flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors',
                      mobileStage === stage
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                    )}
                  >
                    {stage}
                    <Badge variant="outline" className={cn('ml-0.5 h-5 min-w-[20px] justify-center text-xs', mobileStage === stage && 'border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground')}>
                      {cands.length}
                    </Badge>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Mobile: single stage view */}
          <div className="md:hidden">
            {(() => {
              const stage = mobileStage
              const cands = allCandidates.filter((c) => candidateStages[c.id] === stage)
              const isAdding = addingToStage === stage
              const query = addCandidateQuery.toLowerCase()
              const pool = professionals.filter((p) => {
                if (candidateStages[p.id]) return false
                if (query && !p.name.toLowerCase().includes(query) && !p.company.toLowerCase().includes(query) && !p.industry.toLowerCase().includes(query)) return false
                return true
              })
              return (
                <div className={cn('rounded-xl border border-border border-t-4 bg-muted/30 p-3', STAGE_COLORS[stage])}>
                  <div className="mb-3 flex items-center justify-between px-1">
                    <span className="text-sm font-semibold">{stage}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline" className="text-xs">{cands.length}</Badge>
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-primary hover:bg-primary/10" onClick={() => { setAddingToStage(isAdding ? null : stage); setAddCandidateQuery('') }}>
                        {isAdding ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  </div>
                  {isAdding && (
                    <div className="mb-3 space-y-2">
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input value={addCandidateQuery} onChange={(e) => setAddCandidateQuery(e.target.value)} placeholder="Search professionals..." className="h-8 pl-8 text-xs" autoFocus />
                      </div>
                      <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-border bg-background p-1.5">
                        {pool.length === 0 && <p className="py-3 text-center text-[11px] text-muted-foreground">No available candidates</p>}
                        {pool.slice(0, 8).map((p) => (
                          <button key={p.id} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-muted/50 transition-colors" onClick={() => addCandidateToStage(p, stage)}>
                            <GAvatar name={p.name} color={p.gradient} className="h-7 w-7 text-[9px]" />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold">{p.name}</div>
                              <div className="truncate text-xs text-muted-foreground">{p.designation} · {p.company}</div>
                            </div>
                            <Plus className="h-3.5 w-3.5 shrink-0 text-primary" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {cands.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">No candidates in this stage</p>
                  ) : (
                    <div className="space-y-2">
                      {cands.map((c) => {
                        const next = nextStage(stage)
                        return (
                          <div key={c.id} className="flex items-center gap-2.5 rounded-lg border border-border bg-background p-2.5">
                               <GAvatar name={c.name} color={c.gradient} className="h-8 w-8 text-xs" />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold">{c.name}</div>
                              <div className="truncate text-xs text-muted-foreground">{c.role} · {c.company}</div>
                            </div>
                            {next && (
                              <Button variant="ghost" size="sm" className="h-7 shrink-0 text-xs text-primary hover:bg-primary/10" onClick={() => advanceCandidate(c.id)}>
                                Move to {next}
                              </Button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })()}
          </div>

          {/* Desktop: 4-column kanban */}
          <div className="hidden md:grid md:grid-cols-4 md:gap-4">
            {(STAGES).map((stage) => {
              const cands = allCandidates.filter((c) => candidateStages[c.id] === stage)
              const isAdding = addingToStage === stage
              const query = addCandidateQuery.toLowerCase()
              const pool = professionals.filter((p) => {
                if (candidateStages[p.id]) return false
                if (query && !p.name.toLowerCase().includes(query) && !p.company.toLowerCase().includes(query) && !p.industry.toLowerCase().includes(query)) return false
                return true
              })
              return (
                <div key={stage} className={cn('rounded-xl border border-border border-t-4 bg-muted/30 p-3', STAGE_COLORS[stage])}>
                  <div className="mb-3 flex items-center justify-between px-1">
                    <span className="text-sm font-semibold">{stage}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline" className="text-xs">{cands.length}</Badge>
                      <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-primary hover:bg-primary/10" onClick={() => { setAddingToStage(isAdding ? null : stage); setAddCandidateQuery('') }}>
                        {isAdding ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  </div>
                  {isAdding && (
                    <div className="mb-3 space-y-2">
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input value={addCandidateQuery} onChange={(e) => setAddCandidateQuery(e.target.value)} placeholder="Search professionals..." className="h-8 pl-8 text-xs" autoFocus />
                      </div>
                      <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-border bg-background p-1.5">
                        {pool.length === 0 && <p className="py-3 text-center text-[11px] text-muted-foreground">No available candidates</p>}
                        {pool.slice(0, 8).map((p) => (
                          <button key={p.id} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-muted/50 transition-colors" onClick={() => addCandidateToStage(p, stage)}>
                            <GAvatar name={p.name} color={p.gradient} className="h-7 w-7 text-[9px]" />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold">{p.name}</div>
                              <div className="truncate text-xs text-muted-foreground">{p.designation} · {p.company}</div>
                            </div>
                            <Plus className="h-3.5 w-3.5 shrink-0 text-primary" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="space-y-2.5">
                    {cands.map((c) => (
                      <motion.div key={c.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                        <Card className="card-hover cursor-grab active:cursor-grabbing">
                          <CardContent className="p-3.5">
                            <div className="flex items-center gap-2.5">
                            <GAvatar name={c.name} color={c.gradient} className="h-8 w-8 text-xs" />
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-semibold">{c.name}</div>
                                <div className="truncate text-[11px] text-muted-foreground">{c.role} · {c.exp}y</div>
                              </div>
                              <span className="flex items-center gap-0.5 text-xs font-semibold"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{c.rating}</span>
                            </div>
                            <div className="mt-2 truncate text-[11px] text-muted-foreground">for {c.company}</div>
                            <div className="mt-2 flex items-center justify-between">
                              <Chip tone={c.source === 'Referral' ? 'primary' : 'default'}>{c.source}</Chip>
                              <button className="flex items-center text-[11px] font-medium text-primary hover:underline" onClick={() => advanceCandidate(c.id)}>
                                Advance <ChevronRight className="h-3 w-3" />
                              </button>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    ))}
                    {cands.length === 0 && !isAdding && (
                      <div className="rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">No candidates yet</div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </TabsContent>

        <TabsContent value="applications" className="mt-5">
          <ApplicationsPanel jobs={jobs} user={user} />
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={deleteTargetId !== null}
        onOpenChange={(open) => { if (!open) setDeleteTargetId(null) }}
        title="Close job posting"
        description="Candidates stop seeing it and can't apply. You can reopen it later."
        confirmLabel="Close job"
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={pauseTargetId !== null}
        onOpenChange={(open) => { if (!open) setPauseTargetId(null) }}
        title="Pause job posting"
        description="This will pause the job posting and hide it from candidates."
        confirmLabel="Pause"
        variant="default"
        onConfirm={() => {
          if (pauseTargetId) handlePauseResume(pauseTargetId)
          setPauseTargetId(null)
        }}
      />

      <ConfirmDialog
        open={bulkAction !== null}
        onOpenChange={(open) => { if (!open) setBulkAction(null) }}
        title={bulkAction === 'pause' ? 'Pause selected jobs' : 'Close selected jobs'}
        description={`This will ${bulkAction === 'pause' ? 'pause' : 'close'} ${selectedJobIds.size} job posting${selectedJobIds.size > 1 ? 's' : ''}. Candidates stop seeing ${selectedJobIds.size > 1 ? 'them' : 'it'}. You can reopen ${selectedJobIds.size > 1 ? 'them' : 'it'} later.`}
        confirmLabel={bulkAction === 'pause' ? 'Pause' : 'Close'}
        onConfirm={handleBulkAction}
      />
    </div>
  )
}
