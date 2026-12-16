import { useEffect, useState } from 'react'
import { safeHref } from '@/lib/safeHref'
import { useParams, Link } from 'react-router'
import { motion } from 'framer-motion'
import {
  Briefcase, MapPin, Clock, DollarSign, Building2, ArrowLeft,
  Bookmark, BookmarkCheck, Share2, Users, Star, ExternalLink, Copy,
  CalendarClock, AlertTriangle,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { CompanyChip, EmptyState } from '@/components/ui-kit'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { ListSkeleton } from '@/components/ui/skeleton'
import { supabase } from '@/lib/supabase'
import { profileUrl } from '@/data/constants'
import { submitApplication } from '@/lib/v2/api'
import { getSkillGap } from '@/lib/v2/matching'

interface JobDetail {
  id: string
  title: string
  department: string
  location: string
  type: string
  salary: string
  description: string
  requirements: string
  application_url: string
  track: string
  status: string
  posted_at: string
  expires_at: string
  recruiter_id: string
  applicants: number
  referrals: number
  recruiter_name: string
  recruiter_slug: string
}

function extractExperience(description: string | null): string | null {
  const lower = (description ?? '').toLowerCase()
  const match = lower.match(/(\d+)\+?\s*(?:years|yrs)?\s*(?:of)?\s*experience/)
  if (match) return `${match[1]}+ yrs`
  if (lower.includes('fresher') || lower.includes('entry level') || lower.includes('entry-level')) return 'Entry level'
  if (lower.includes('senior')) return 'Senior'
  return null
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { role } = useApp()
  const [job, setJob] = useState<JobDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [bookmarked, setBookmarked] = useState(false)
  const [bookmarkLoading, setBookmarkLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [applying, setApplying] = useState(false)
  const [applied, setApplied] = useState(false)
  const [skillGap, setSkillGap] = useState<{ matching: string[]; missing: string[]; gap_score: number } | null>(null)

  useEffect(() => {
    if (!id) return
    const load = async () => {
      setLoading(true)
      try {
        const { data: jobRow, error: jobErr } = await supabase
          .from('jobs')
          .select('id, title, department, location, type, salary_range, description, requirements, application_url, track, status, posted_at, expires_at, recruiter_id, applicants, referrals')
          .eq('id', id)
          .maybeSingle()

        if (jobErr || !jobRow) {
          toast.error('Job not found')
          setLoading(false)
          return
        }

        let recruiterName = ''
        let recruiterSlug = ''
        if (jobRow.recruiter_id) {
          const { data: u } = await supabase
            .from('users')
            .select('full_name, slug')
            .eq('id', jobRow.recruiter_id)
            .maybeSingle()
          if (u) {
            recruiterName = u.full_name ?? ''
            recruiterSlug = u.slug ?? ''
          }
        }

        setJob({
          ...jobRow,
          salary: jobRow.salary_range ?? '',
          description: jobRow.description ?? '',
          requirements: jobRow.requirements ?? '',
          application_url: jobRow.application_url ?? '',
          track: jobRow.track ?? '',
          status: jobRow.status ?? 'active',
          expires_at: jobRow.expires_at ?? '',
          recruiter_name: recruiterName,
          recruiter_slug: recruiterSlug,
        })

        if (user?.id && jobRow.id) {
          const { data: profileSkills } = await supabase
            .from('profile_skills')
            .select('skill_id')
            .eq('profile_id', user.id)
          const candidateSkillIds = (profileSkills ?? []).map((s: { skill_id: string }) => s.skill_id)

          const { data: jobSkills } = await supabase
            .from('job_skills')
            .select('skill_id')
            .eq('job_id', jobRow.id)
          const jobSkillIds = (jobSkills ?? []).map((s: { skill_id: string }) => s.skill_id)

          if (candidateSkillIds.length > 0 && jobSkillIds.length > 0) {
            setSkillGap(getSkillGap(candidateSkillIds, jobSkillIds))
          }

          const { data: existingApp } = await supabase
            .from('applications')
            .select('id')
            .eq('candidate_id', user.id)
            .eq('job_id', jobRow.id)
            .maybeSingle()
          if (existingApp) setApplied(true)
        }
      } catch (err) {
        console.error('Failed to load job:', err)
        toast.error('Failed to load job details')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id])

  useEffect(() => {
    if (!user || !id) return
    const check = async () => {
      const { data, error } = await supabase
        .from('job_bookmarks')
        .select('job_id')
        .eq('user_id', user.id)
        .eq('job_id', id)
        .maybeSingle()
      if (error) {
        console.error('Failed to load job bookmark:', error)
        return
      }
      setBookmarked(!!data)
    }
    check()
  }, [user, id])

  const toggleBookmark = async () => {
    if (!user || !id) return
    setBookmarkLoading(true)
    try {
      const { error } = bookmarked
        ? await supabase.from('job_bookmarks').delete().eq('user_id', user.id).eq('job_id', id)
        : await supabase.from('job_bookmarks').insert({ user_id: user.id, job_id: id })
      if (error) {
        console.error('Failed to update job bookmark:', error)
        toast.error('Failed to update bookmark')
        return
      }
      setBookmarked(!bookmarked)
      toast.success(bookmarked ? 'Bookmark removed' : 'Job bookmarked')
    } catch (err) {
      console.error('Failed to update job bookmark:', err)
      toast.error('Failed to update bookmark')
    } finally {
      setBookmarkLoading(false)
    }
  }

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    toast.success('Link copied to clipboard')
    setTimeout(() => setCopied(false), 2000)
  }

  const shareNative = () => {
    if (navigator.share && job) {
      navigator.share({ title: job.title, url: window.location.href })
    } else {
      copyLink()
    }
  }

  const handleApply = async () => {
    if (!user?.id || !id || applying || applied) return
    setApplying(true)
    try {
      await submitApplication({ candidateId: user.id, jobId: id })
      setApplied(true)
      toast.success('Application submitted!')
    } catch {
      toast.error('Failed to submit application')
    } finally {
      setApplying(false)
    }
  }

  if (loading) return <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8"><ListSkeleton count={3} /></div>

  if (!job) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:px-8"><EmptyState
        icon={Briefcase}
        title="Job not found"
        description="This job may have been removed or the link may be outdated."
        primaryCtaLabel="Back to jobs"
        primaryCtaHref={role === 'recruiter' ? '/recruiter/jobs' : '/job-seeker/browse-jobs'}
      /></div>
    )
  }

  const postedDate = new Date(job.posted_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const daysAgo = Math.floor((Date.now() - new Date(job.posted_at).getTime()) / 86400000)

  const hasSecondaryActions = role === 'student' || !!safeHref(job.application_url)
  const primaryActions = role === 'student' ? (
    <>
      {applied ? (
        <Button className="w-full" disabled variant="outline">
          Application Submitted
        </Button>
      ) : job.expires_at && new Date(job.expires_at) < new Date() ? (
        <Button className="w-full" disabled>
          Applications Closed
        </Button>
      ) : (
        <Button
          className="w-full bg-primary text-white shadow-sm hover:shadow-md transition-all duration-200"
          onClick={handleApply}
          disabled={applying}
        >
          {applying ? 'Submitting…' : 'Apply via DirectRefer'}
        </Button>
      )}
      <Button variant="outline" className="w-full" asChild>
        <Link to={`/job-seeker/request-referral?role=${encodeURIComponent(job.title)}`}>Request Referral</Link>
      </Button>
    </>
  ) : role === 'professional' ? (
    <Button className="w-full bg-primary text-white shadow-sm hover:shadow-md transition-all duration-200" asChild>
      <Link to="/professional/referrals">View referral requests</Link>
    </Button>
  ) : null

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-36 pt-6 sm:px-6 lg:px-8 lg:pb-10">
      <div className="flex items-center gap-2">
        <Link to={role === 'recruiter' ? '/recruiter/jobs' : '/job-seeker/browse-jobs'} className="text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <span className="text-xs text-muted-foreground">Back to jobs</span>
      </div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
          <CardContent className="p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
              {job.recruiter_id ? (
                <Link to={profileUrl('recruiter', job.recruiter_id, job.recruiter_slug)}>
                  <CompanyChip name={job.recruiter_name || 'Co'} className="h-12 w-12 rounded-xl text-sm hover:ring-2 hover:ring-primary/30 transition-all" />
                </Link>
              ) : (
                <CompanyChip name={job.recruiter_name || 'Co'} className="h-12 w-12 rounded-xl text-sm" />
              )}
              <div className="min-w-0 flex-1">
                <h1 className="text-xl font-bold">{job.title}</h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  {job.recruiter_name && (
                    <Link to={profileUrl('recruiter', job.recruiter_id, job.recruiter_slug)} className="hover:text-foreground transition-colors">
                      {job.recruiter_name}
                    </Link>
                  )}
                  <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {job.location}</span>
                  <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> {job.type}</span>
                  {job.salary && <span className="flex items-center gap-1"><DollarSign className="h-3.5 w-3.5" /> {job.salary}</span>}
                  {job.department && <span className="flex items-center gap-1"><Building2 className="h-3.5 w-3.5" /> {job.department}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {job.status === 'active' ? (
                  <Badge variant="outline" className="border-emerald-500/25 bg-emerald-500/10 text-emerald-500 text-xs">Active</Badge>
                ) : (
                  <Badge variant="outline" className="text-xs capitalize text-muted-foreground">{job.status.replace(/_/g, ' ')}</Badge>
                )}
                <Button
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 sm:h-9 sm:w-9"
                  aria-label={bookmarked ? 'Remove from saved jobs' : 'Save job'}
                  onClick={toggleBookmark}
                  disabled={bookmarkLoading}
                >
                  {bookmarked ? <BookmarkCheck className="h-4 w-4 text-primary fill-primary" /> : <Bookmark className="h-4 w-4" />}
                </Button>
                <Button variant="outline" size="icon" className="h-11 w-11 sm:h-9 sm:w-9" aria-label="Share job" onClick={shareNative}>
                  {copied ? <Copy className="h-4 w-4 text-primary" /> : <Share2 className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 sm:gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><Users className="h-4 w-4" /> {job.applicants} applicants</span>
              <span className="flex items-center gap-1 text-primary"><Star className="h-4 w-4" /> {job.referrals} referrals</span>
              <span className="flex items-center gap-1"><Clock className="h-4 w-4" /> Posted {postedDate} ({daysAgo}d ago)</span>
            </div>

            {job.expires_at && (() => {
              const deadline = new Date(job.expires_at)
              const now = new Date()
              const daysLeft = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
              const isExpired = daysLeft <= 0
              const isUrgent = daysLeft > 0 && daysLeft <= 7
              return (
                <div className={`mt-4 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm ${
                  isExpired
                    ? 'border-rose-500/25 bg-rose-500/5 text-rose-500'
                    : isUrgent
                    ? 'border-amber-500/25 bg-amber-500/5 text-amber-500'
                    : 'border-border bg-muted/30 text-foreground'
                }`}>
                  {isExpired ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <CalendarClock className="h-4 w-4 shrink-0" />}
                  <span className="font-medium">
                    {isExpired
                      ? 'Application deadline has passed'
                      : isUrgent
                      ? `Application deadline in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`
                      : `Application deadline: ${deadline.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`
                    }
                  </span>
                </div>
              )
            })()}
          </CardContent>
        </Card>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {job.description && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
                <CardContent className="p-4 sm:p-6">
                  <h2 className="text-base font-semibold">About the role</h2>
                  <Separator className="my-3" />
                  <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap text-muted-foreground">
                    {job.description}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {job.requirements && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
              <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
                <CardContent className="p-4 sm:p-6">
                  <h2 className="text-base font-semibold">Requirements</h2>
                  <Separator className="my-3" />
                  <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap text-muted-foreground">
                    {job.requirements}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {!job.description && !job.requirements && (
            <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Briefcase className="h-10 w-10 text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">No detailed description available for this position.</p>
                <p className="text-xs text-muted-foreground mt-1">Contact the recruiter for more information.</p>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6 lg:sticky lg:top-6">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
              <CardContent className="p-4 sm:p-6 space-y-4">
                <h2 className="text-base font-semibold">Job details</h2>
                <Separator />
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Location</span>
                    <span className="font-medium">{job.location}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Job type</span>
                    <span className="font-medium">{job.type}</span>
                  </div>
                  {extractExperience(job.description) && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Experience</span>
                      <span className="font-medium">{extractExperience(job.description)}</span>
                    </div>
                  )}
                  {job.salary && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Salary</span>
                      <span className="font-medium">{job.salary}</span>
                    </div>
                  )}
                  {job.department && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Department</span>
                      <span className="font-medium">{job.department}</span>
                    </div>
                  )}
                  {job.track && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Track</span>
                      <span className="font-medium capitalize">{job.track}</span>
                    </div>
                  )}
                  {job.expires_at && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Deadline</span>
                      <span className="font-medium">
                        {new Date(job.expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div className={hasSecondaryActions ? undefined : 'hidden lg:block'} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
              <CardContent className="p-4 sm:p-6 space-y-3">
                <h2 className="text-base font-semibold">Actions</h2>
                <Separator />
                {primaryActions && <div className="hidden space-y-3 lg:block">{primaryActions}</div>}
                {role === 'student' && (
                  <Button variant="outline" className="w-full" asChild>
                    <Link to="/job-seeker/professionals">Find a Professional</Link>
                  </Button>
                )}
                {safeHref(job.application_url) && (
                  <Button variant="outline" className="w-full gap-2" asChild>
                    <a href={safeHref(job.application_url)} target="_blank" rel="noopener noreferrer">Apply directly <ExternalLink className="h-3.5 w-3.5" /></a>
                  </Button>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {skillGap && role === 'student' && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.28 }}>
              <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
                <CardContent className="p-4 sm:p-6 space-y-3">
                  <h2 className="text-base font-semibold">Skill match</h2>
                  <Separator />
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Match score</span>
                    <span className={`font-bold ${skillGap.gap_score >= 70 ? 'text-emerald-500' : skillGap.gap_score >= 40 ? 'text-amber-500' : 'text-rose-500'}`}>
                      {skillGap.gap_score}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${skillGap.gap_score >= 70 ? 'bg-emerald-500' : skillGap.gap_score >= 40 ? 'bg-amber-500' : 'bg-rose-500'}`}
                      style={{ width: `${skillGap.gap_score}%` }}
                    />
                  </div>
                  {skillGap.matching.length > 0 && (
                    <div>
                      <div className="text-xs font-medium text-emerald-600 mb-1.5">Matching skills</div>
                      <div className="flex flex-wrap gap-1">
                        {skillGap.matching.map((s) => (
                          <span key={s} className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600">{s}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {skillGap.missing.length > 0 && (
                    <div>
                      <div className="text-xs font-medium text-rose-600 mb-1.5">Missing skills</div>
                      <div className="flex flex-wrap gap-1">
                        {skillGap.missing.map((s) => (
                          <span key={s} className="rounded-md bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-600">{s}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {job.recruiter_id && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
              <Card className="transition-[border-color,box-shadow] duration-200 hover:border-border/80 hover:shadow-sm">
                <CardContent className="p-4 sm:p-6">
                  <h2 className="text-base font-semibold mb-3">Posted by</h2>
                  <Link to={profileUrl('recruiter', job.recruiter_id, job.recruiter_slug)} className="flex items-center gap-3 group">
                    <CompanyChip name={job.recruiter_name || 'Co'} className="h-10 w-10 rounded-xl text-xs group-hover:ring-2 group-hover:ring-primary/30 transition-all" />
                    <div>
                      <p className="text-sm font-medium group-hover:text-primary transition-colors">{job.recruiter_name || 'Recruiter'}</p>
                      <p className="text-xs text-muted-foreground">View company profile</p>
                    </div>
                  </Link>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>
      </div>

      {primaryActions && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-border/40 bg-background/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-lg lg:hidden">
          <div className="grid grid-cols-2 gap-2 p-3 [&>*:only-child]:col-span-2 [&_button]:h-11 [&_a]:h-11">
            {primaryActions}
          </div>
        </div>
      )}
    </div>
  )
}
