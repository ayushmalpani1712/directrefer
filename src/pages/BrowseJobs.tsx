import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Bookmark, BookmarkCheck, Briefcase, CalendarClock, ChevronRight, Share2, X } from 'lucide-react'
import { toast } from 'sonner'
import { LIST_CARD, LIST_STACK, Button, EmptyState, FilterBar, NativeSelect, SkeletonRows } from '@/components/ds'
import { cn } from '@/lib/utils'
import { CompanyChip, GAvatar } from '@/components/ui-kit'
import { companyLogo } from '@/lib/companyLogo'
import { ShareSheet } from '@/components/ShareSheet'
import { LoadMore, useProgressive } from '@/components/search/ProgressiveList'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { profileUrl } from '@/data/constants'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import { selectIn } from '@/lib/chunkedIn'
import { JOB_SORTS, JOB_TYPES, searchJobs } from '@/lib/jobSearch'
import { supabase } from '@/lib/supabase'
import { logAndCheckActivity } from '@/lib/suspiciousActivity'

const DEFAULTS = { q: '', type: 'all', saved: false, sort: 'newest' }
const DAY = 86400000

function daysLeft(iso?: string | null) {
  if (!iso) return null
  return Math.ceil((new Date(iso).getTime() - Date.now()) / DAY)
}

export default function BrowseJobs() {
  const { jobs, loading, role } = useApp()
  const { user } = useAuth()
  const { filters: f, setFilters, resetFilters, activeCount } = useUrlFilters(DEFAULTS)
  const [companies, setCompanies] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState<Set<string>>(new Set())
  const [savingId, setSavingId] = useState<string | null>(null)
  const [sharing, setSharing] = useState<{ id: string; title: string } | null>(null)

  const recruiterKey = useMemo(
    () => [...new Set(jobs.filter((j) => j.stage === 'Active' && j.recruiterId).map((j) => j.recruiterId as string))].sort().join(','),
    [jobs],
  )

  useEffect(() => {
    if (!recruiterKey) return
    let cancelled = false
    selectIn<{ user_id: string; company_name: string | null }>(recruiterKey.split(','), (ids) =>
      supabase.from('profiles_recruiter').select('user_id, company_name').in('user_id', ids),
    ).then(({ data }) => {
      if (cancelled) return
      const map: Record<string, string> = {}
      for (const r of data) if (r.company_name) map[r.user_id] = r.company_name
      setCompanies(map)
    })
    return () => { cancelled = true }
  }, [recruiterKey])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    supabase.from('job_bookmarks').select('job_id').eq('user_id', user.id).then(({ data, error }) => {
      if (!cancelled && !error && data) setSaved(new Set(data.map((b: { job_id: string }) => b.job_id)))
    })
    void logAndCheckActivity('data_scraper', { source: 'browse_jobs' }).then(({ blocked }) => {
      if (blocked) toast.warning('You’re browsing very quickly. Please slow down.')
    })
    return () => { cancelled = true }
  }, [user])

  const results = useMemo(() => searchJobs(jobs, f, { companies, saved }), [jobs, f, companies, saved])
  const liveCount = useMemo(() => searchJobs(jobs, DEFAULTS).length, [jobs])
  const { visible, more, showMore, remaining } = useProgressive(results, 24, JSON.stringify(f))

  const toggleSave = async (jobId: string) => {
    if (!user || savingId) return
    setSavingId(jobId)
    const was = saved.has(jobId)
    try {
      const { error } = was
        ? await supabase.from('job_bookmarks').delete().eq('user_id', user.id).eq('job_id', jobId)
        : await supabase.from('job_bookmarks').insert({ user_id: user.id, job_id: jobId })
      if (error) {
        toast.error('Couldn’t update your saved jobs. Try again.')
        return
      }
      setSaved((prev) => {
        const next = new Set(prev)
        if (was) next.delete(jobId)
        else next.add(jobId)
        return next
      })
      toast(was ? 'Removed from saved' : 'Job saved', { duration: 1500 })
    } finally {
      setSavingId(null)
    }
  }

  const chips = [
    ...JOB_TYPES.map((t) => ({ key: t, label: t, active: f.type.toLowerCase() === t.toLowerCase(), onToggle: () => setFilters({ type: f.type.toLowerCase() === t.toLowerCase() ? 'all' : t }) })),
    { key: 'saved', label: 'Saved', active: f.saved, onToggle: () => setFilters({ saved: !f.saved }), count: saved.size },
  ]

  return (
    <div className="w-full space-y-6">
      <header>
        <h1 className="text-[22px] font-semibold leading-tight tracking-tight sm:text-[25px] [.mobile-shell_&]:sr-only">Jobs</h1>
        <p className="mt-1.5 [.mobile-shell_&]:mt-0 text-sm text-muted-foreground">
          {loading ? 'Open roles you can ask to be referred for.' : `${liveCount} open role${liveCount === 1 ? '' : 's'} you can ask to be referred for.`}
        </p>
      </header>

      <FilterBar
        search={f.q}
        onSearch={(q) => setFilters({ q })}
        placeholder="Search by title, company or location"
        chips={chips}
        count={loading ? undefined : results.length}
        noun={['job', 'jobs']}
        onClear={resetFilters}
        trailing={
          <>
            <label className="sr-only" htmlFor="job-sort">Sort by</label>
            <NativeSelect id="job-sort" value={f.sort} onChange={(e) => setFilters({ sort: e.target.value })} className="w-auto min-w-[9.5rem]">
              {JOB_SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </NativeSelect>
          </>
        }
      />

      <section className={cn((loading || results.length === 0) && 'overflow-hidden rounded-lg border border-[hsl(var(--surface-border))] bg-card')}>
        {loading ? (
          <div className="p-5"><SkeletonRows rows={6} /></div>
        ) : results.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title={liveCount === 0 ? 'No open jobs right now' : f.saved && saved.size === 0 ? 'No saved jobs' : 'No jobs match these filters'}
            description={liveCount === 0 ? 'You can still ask professionals for referrals to roles at their companies.' : 'Try fewer filters or a broader search.'}
            action={
              activeCount > 0
                ? <Button variant="secondary" size="sm" onClick={resetFilters}><X className="size-3.5" aria-hidden /> Clear filters</Button>
                : role === 'individual' ? <Button asChild variant="secondary" size="sm"><Link to="/app/professionals">Get a referral</Link></Button> : undefined
            }
          />
        ) : (
          <ul className={LIST_STACK}>
            {visible.map((j) => {
              const company = j.recruiterId ? companies[j.recruiterId] : undefined
              const left = daysLeft(j.expires_at)
              const isSaved = saved.has(j.id)
              const facts = [company, j.location, j.type, j.salary].filter(Boolean)
              return (
                <li key={j.id} className={LIST_CARD}>
                  <article className="relative flex items-start gap-3 px-4 py-4 transition-colors hover:bg-[hsl(var(--surface-hover))] sm:items-center sm:px-6">
                    {j.recruiterId && company ? (
                      <Link to={profileUrl('recruiter', j.recruiterId, j.recruiterSlug)} className="tap-target focus-ring relative z-10 shrink-0 rounded-full" aria-label={`${company} company page`}>
                        {companyLogo(company) ? <CompanyChip name={company} className="size-10 rounded-full" /> : <GAvatar name={company} userId={j.recruiterId} className="size-10 text-xs" />}
                      </Link>
                    ) : (
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[hsl(var(--surface-border))] text-muted-foreground" aria-hidden>
                        <Briefcase className="size-4" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold leading-snug">
                        <Link to={`/jobs/${j.id}`} className="tap-target after:absolute after:inset-0 focus-visible:outline-none">{j.title}</Link>
                      </h3>
                      {facts.length > 0 && <p className="mt-0.5 text-[13px] text-muted-foreground">{facts.join(' · ')}</p>}
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>{j.postedDaysAgo === 0 ? 'Posted today' : `Posted ${j.postedDaysAgo} day${j.postedDaysAgo === 1 ? '' : 's'} ago`}</span>
                        <span><span className="font-mono tabular-nums">{j.applicants}</span> applied</span>
                        {j.referrals > 0 && <span><span className="font-mono tabular-nums">{j.referrals}</span> referred</span>}
                        {left !== null && left > 0 && left <= 14 && (
                          <span className={left <= 7 ? 'inline-flex items-center gap-1 font-medium text-warning' : 'inline-flex items-center gap-1'}>
                            <CalendarClock className="size-3" aria-hidden />
                            {left <= 7 ? `Closes in ${left} day${left === 1 ? '' : 's'}` : `Closes ${new Date(j.expires_at as string).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="relative z-10 flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => toggleSave(j.id)}
                        disabled={savingId === j.id}
                        aria-pressed={isSaved}
                        aria-label={isSaved ? `Remove ${j.title} from saved` : `Save ${j.title}`}
                        className="focus-ring flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-[hsl(var(--surface-hover))] hover:text-foreground disabled:opacity-50"
                      >
                        {isSaved ? <BookmarkCheck className="size-4 text-primary" /> : <Bookmark className="size-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSharing({ id: j.id, title: j.title })}
                        aria-label={`Share ${j.title}`}
                        className="focus-ring flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-[hsl(var(--surface-hover))] hover:text-foreground disabled:opacity-50"
                      >
                        <Share2 className="size-4" />
                      </button>
                      <ChevronRight className="ml-1 hidden size-4 text-muted-foreground sm:block" aria-hidden />
                    </div>
                  </article>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      {sharing && (
        <ShareSheet
          open
          onOpenChange={(o) => { if (!o) setSharing(null) }}
          kind="job"
          path={`/jobs/${sharing.id}`}
          title="Share this job"
          label={sharing.title}
          text={`${sharing.title} on DirectRefer`}
        />
      )}
      {!loading && results.length > 0 && <LoadMore more={more} onMore={showMore} remaining={remaining} />}
    </div>
  )
}
