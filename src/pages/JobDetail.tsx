import { useAuth } from '@/context/AuthContext'
import { Button, BackButton, IconButton, StatusBadge } from '@/components/ds'
import { cn } from '@/lib/utils'
import { useEffect, useState } from 'react'
import { safeHref } from '@/lib/safeHref'
import { useParams, Link } from 'react-router'
import {
  Briefcase, 
  Bookmark, BookmarkCheck, Share2, ExternalLink,
  CalendarClock, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { ShareSheet } from '@/components/ShareSheet'
import { CompanyChip, EmptyState } from '@/components/ui-kit'
import { useApp } from '@/context/AppContext'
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
  const [sharing, setSharing] = useState(false)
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
        primaryCtaHref={role === 'recruiter' ? '/recruiter/jobs' : '/app/browse-jobs'}
      /></div>
    )
  }

  const postedDate = new Date(job.posted_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  const deadline = job.expires_at ? new Date(job.expires_at) : null
  const daysLeft = deadline ? Math.ceil((deadline.getTime() - Date.now()) / 86400000) : null
  const expired = daysLeft !== null && daysLeft <= 0
  const urgent = daysLeft !== null && daysLeft > 0 && daysLeft <= 7
  const directUrl = safeHref(job.application_url)
  const backTo = role === 'recruiter' ? '/recruiter/jobs' : '/app/browse-jobs'
  const experience = extractExperience(job.description)
  const facts = [
    { label: 'Location', value: job.location },
    { label: 'Job type', value: job.type },
    { label: 'Experience', value: experience },
    { label: 'Salary', value: job.salary },
    { label: 'Department', value: job.department },
    { label: 'Track', value: job.track ? <span className="capitalize">{job.track.replace(/_/g, ' ')}</span> : null },
    { label: 'Deadline', value: deadline ? deadline.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null },
    { label: 'Posted', value: postedDate },
    { label: 'Applicants', value: job.applicants },
    { label: 'Referrals', value: job.referrals },
  ].filter((f) => f.value !== null && f.value !== undefined && f.value !== '')

  const primaryActions = role === 'individual' ? (
    <>
      {applied ? (
        <Button className="w-full" disabled variant="secondary">Application submitted</Button>
      ) : expired ? (
        <Button className="w-full" disabled>Applications closed</Button>
      ) : (
        <Button className="w-full" onClick={handleApply} disabled={applying}>{applying ? 'Submitting…' : 'Apply via DirectRefer'}</Button>
      )}
      <Button variant="secondary" className="w-full" asChild>
        <Link to={`/app/request-referral?role=${encodeURIComponent(job.title)}`}>Request referral</Link>
      </Button>
    </>
  ) : null

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-36 pt-6 sm:px-6 lg:px-8 lg:pb-12">
      {sharing && id && (
        <ShareSheet open onOpenChange={setSharing} kind="job" path={`/jobs/${id}`} title="Share this job" label={job.title} text={`${job.title} on DirectRefer`} />
      )}
      <BackButton to={backTo} label="Back to jobs" />

      <header className="mt-5 flex flex-col gap-5 border-b border-v3-line pb-7 sm:flex-row sm:items-start">
        {job.recruiter_id ? (
          <Link to={profileUrl('recruiter', job.recruiter_id, job.recruiter_slug)} className="focus-ring shrink-0 self-start rounded-xl" aria-label={`${job.recruiter_name || 'Company'} profile`}>
            <CompanyChip name={job.recruiter_name || 'Co'} className="size-14 rounded-xl text-base" />
          </Link>
        ) : (
          <CompanyChip name={job.recruiter_name || 'Co'} className="size-14 rounded-xl text-base" />
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-[26px] font-semibold leading-[1.12] tracking-[-0.03em] text-v3-ink [overflow-wrap:anywhere] sm:text-[34px]">{job.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-v3-mute">
            {job.recruiter_name && <Link to={profileUrl('recruiter', job.recruiter_id, job.recruiter_slug)} className="tap-target font-medium text-v3-ink-2 hover:underline">{job.recruiter_name}</Link>}
            {job.location && <span>{job.location}</span>}
            {job.type && <span>{job.type}</span>}
          </p>
          {(expired || urgent) && (
            <p className={cn('mt-4 inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium', expired ? 'bg-error/10 text-error' : 'bg-warning/10 text-warning')}>
              {expired ? <AlertTriangle className="size-4 shrink-0" aria-hidden /> : <CalendarClock className="size-4 shrink-0" aria-hidden />}
              {expired ? 'Application deadline has passed' : `Application deadline in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={job.status} />
          <IconButton label={bookmarked ? 'Remove from saved jobs' : 'Save job'} variant="secondary" size="icon" onClick={toggleBookmark} disabled={bookmarkLoading}>
            {bookmarked ? <BookmarkCheck className="size-4 text-primary" /> : <Bookmark className="size-4" />}
          </IconButton>
          <IconButton label="Share job" variant="secondary" size="icon" onClick={() => setSharing(true)}><Share2 className="size-4" /></IconButton>
        </div>
      </header>

      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-14">
        <div className="min-w-0 space-y-10">
          {job.description && (
            <section>
              <h2 className="text-xl font-semibold tracking-[-0.02em]">About the role</h2>
              <div className="mt-3 max-w-[68ch] whitespace-pre-wrap text-base leading-relaxed text-v3-ink-2 [overflow-wrap:anywhere]">{job.description}</div>
            </section>
          )}
          {job.requirements && (
            <section>
              <h2 className="text-xl font-semibold tracking-[-0.02em]">Requirements</h2>
              <div className="mt-3 max-w-[68ch] whitespace-pre-wrap text-base leading-relaxed text-v3-ink-2 [overflow-wrap:anywhere]">{job.requirements}</div>
            </section>
          )}
          {!job.description && !job.requirements && (
            <section>
              <h2 className="text-xl font-semibold tracking-[-0.02em]">About the role</h2>
              <p className="mt-3 text-base text-v3-mute">No detailed description available for this position. Contact the recruiter for more information.</p>
            </section>
          )}
          {skillGap && role === 'individual' && (
            <section>
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="text-xl font-semibold tracking-[-0.02em]">Skill match</h2>
                <span className="text-xl font-semibold tabular-nums">{skillGap.gap_score}%</span>
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-v3-raised"><div className="h-full rounded-full bg-primary" style={{ width: `${skillGap.gap_score}%` }} /></div>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {skillGap.matching.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium">Matching skills</h3>
                    <ul className="mt-2 flex flex-wrap gap-1.5">{skillGap.matching.map((s) => <li key={s} className="rounded-full bg-success/10 px-3 py-1 text-[13px] text-success">{s}</li>)}</ul>
                  </div>
                )}
                {skillGap.missing.length > 0 && (
                  <div>
                    <h3 className="text-sm font-medium">Missing skills</h3>
                    <ul className="mt-2 flex flex-wrap gap-1.5">{skillGap.missing.map((s) => <li key={s} className="rounded-full bg-v3-raised px-3 py-1 text-[13px] text-v3-ink-2">{s}</li>)}</ul>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-6">
          {(role === 'individual' || directUrl) && (
            <div className="space-y-2.5">
              {primaryActions && <div className="hidden space-y-2.5 lg:block">{primaryActions}</div>}
              {role === 'individual' && <Button variant="secondary" className="w-full" asChild><Link to="/app/professionals">Find a professional</Link></Button>}
              {directUrl && <Button variant="secondary" className="w-full gap-2" asChild><a href={directUrl} target="_blank" rel="noopener noreferrer">Apply directly <ExternalLink className="size-3.5" aria-hidden /></a></Button>}
            </div>
          )}
          <section className="rounded-xl border border-v3-line bg-card p-5 shadow-xs">
            <h2 className="text-[17px] font-semibold tracking-[-0.016em]">Job details</h2>
            <dl className="mt-3 divide-y divide-v3-line text-[15px]">
              {facts.map((f) => (
                <div key={f.label} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-v3-mute">{f.label}</dt>
                  <dd className="min-w-0 text-right font-medium tabular-nums [overflow-wrap:anywhere]">{f.value}</dd>
                </div>
              ))}
            </dl>
            {job.recruiter_id && (
              <Link to={profileUrl('recruiter', job.recruiter_id, job.recruiter_slug)} className="tap-target mt-2 flex items-center gap-3 border-t border-v3-line pt-4 hover:underline">
                <CompanyChip name={job.recruiter_name || 'Co'} className="size-9 rounded-lg text-xs" />
                <span className="min-w-0 text-[15px] font-medium">Posted by {job.recruiter_name || 'Recruiter'}</span>
              </Link>
            )}
          </section>
        </aside>
      </div>

      {primaryActions && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-v3-line bg-background pb-[env(safe-area-inset-bottom,0px)] lg:hidden">
          <div className="grid grid-cols-2 gap-2 p-3 [&>*:only-child]:col-span-2 [&_a]:h-11 [&_button]:h-11">{primaryActions}</div>
        </div>
      )}
    </div>
  )
}
