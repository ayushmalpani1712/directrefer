import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Bookmark, BookmarkCheck, Briefcase, CalendarClock, Clock, MapPin, Share2, Star, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button, EmptyState, FilterBar, NativeSelect, PageHeader, Skeleton, Surface } from '@/components/ds'
import { CompanyChip } from '@/components/ui-kit'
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

  const share = async (jobId: string, title: string) => {
    const url = `${window.location.origin}/jobs/${jobId}`
    if (navigator.share) {
      navigator.share({ title, url }).catch(() => {})
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link copied')
    } catch {
      toast.error('Couldn’t copy the link.')
    }
  }

  const chips = [
    ...JOB_TYPES.map((t) => ({ key: t, label: t, active: f.type.toLowerCase() === t.toLowerCase(), onToggle: () => setFilters({ type: f.type.toLowerCase() === t.toLowerCase() ? 'all' : t }) })),
    { key: 'saved', label: 'Saved', active: f.saved, onToggle: () => setFilters({ saved: !f.saved }), count: saved.size },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jobs"
        description={loading ? 'Open roles you can ask to be referred for.' : `${liveCount} open role${liveCount === 1 ? '' : 's'} you can ask to be referred for.`}
      />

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

      {loading ? (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="surface space-y-3 p-5"><div className="flex gap-3"><Skeleton className="size-10 rounded-xl" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/2" /></div></div><Skeleton className="h-3 w-1/3" /></div>
          ))}
        </div>
      ) : results.length === 0 ? (
        <Surface>
          <EmptyState
            icon={Briefcase}
            title={liveCount === 0 ? 'No open jobs right now' : f.saved && saved.size === 0 ? 'No saved jobs' : 'No jobs match these filters'}
            description={liveCount === 0 ? 'You can still ask professionals for referrals to roles at their companies.' : 'Try fewer filters or a broader search.'}
            action={
              activeCount > 0
                ? <Button variant="secondary" size="sm" onClick={resetFilters}><X className="size-3.5" aria-hidden /> Clear filters</Button>
                : role === 'student' ? <Button asChild variant="secondary" size="sm"><Link to="/job-seeker/professionals">Find professionals</Link></Button> : undefined
            }
          />
        </Surface>
      ) : (
        <>
          <ul className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
            {visible.map((j) => {
              const company = j.recruiterId ? companies[j.recruiterId] : undefined
              const left = daysLeft(j.expires_at)
              const isSaved = saved.has(j.id)
              return (
                <li key={j.id}>
                  <article className="surface surface-interactive relative flex h-full flex-col p-5">
                    <div className="flex items-start gap-3">
                      {j.recruiterId ? (
                        <Link to={profileUrl('recruiter', j.recruiterId, j.recruiterSlug)} className="focus-ring relative z-10 shrink-0 rounded-xl" aria-label={company ? `${company} company page` : 'Company page'}>
                          <CompanyChip name={company ?? 'Co'} className="size-10 rounded-xl text-xs" />
                        </Link>
                      ) : (
                        <CompanyChip name="Co" className="size-10 shrink-0 rounded-xl text-xs" />
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold leading-snug">
                          <Link to={`/jobs/${j.id}`} className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none">{j.title}</Link>
                        </h3>
                        {company && <p className="mt-0.5 truncate text-sm text-muted-foreground">{company}</p>}
                      </div>
                    </div>

                    <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {j.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3" aria-hidden />{j.location}</span>}
                      {j.type && <span className="inline-flex items-center gap-1"><Briefcase className="size-3" aria-hidden />{j.type}</span>}
                      {j.salary && <span>{j.salary}</span>}
                      <span className="inline-flex items-center gap-1"><Clock className="size-3" aria-hidden />{j.postedDaysAgo === 0 ? 'Today' : `${j.postedDaysAgo}d ago`}</span>
                    </p>

                    {left !== null && left > 0 && left <= 14 && (
                      <p className={left <= 7 ? 'mt-2 inline-flex items-center gap-1 text-xs font-medium text-warning' : 'mt-2 inline-flex items-center gap-1 text-xs text-muted-foreground'}>
                        <CalendarClock className="size-3" aria-hidden />
                        {left <= 7 ? `Closes in ${left} day${left === 1 ? '' : 's'}` : `Closes ${new Date(j.expires_at as string).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}
                      </p>
                    )}

                    <div className="flex-1" />
                    <div className="mt-4 flex items-center justify-between border-t border-[hsl(var(--surface-border))] pt-3">
                      <p className="tabular flex gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><Users className="size-3" aria-hidden />{j.applicants} applied</span>
                        {j.referrals > 0 && <span className="inline-flex items-center gap-1 text-primary"><Star className="size-3" aria-hidden />{j.referrals} referred</span>}
                      </p>
                      <div className="relative z-10 flex gap-1">
                        <button
                          type="button"
                          onClick={() => toggleSave(j.id)}
                          disabled={savingId === j.id}
                          aria-pressed={isSaved}
                          aria-label={isSaved ? `Remove ${j.title} from saved` : `Save ${j.title}`}
                          className="focus-ring flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-[hsl(var(--surface-hover))] hover:text-foreground disabled:opacity-50"
                        >
                          {isSaved ? <BookmarkCheck className="size-4 text-primary" /> : <Bookmark className="size-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => share(j.id, j.title)}
                          aria-label={`Share ${j.title}`}
                          className="focus-ring flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-[hsl(var(--surface-hover))] hover:text-foreground"
                        >
                          <Share2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                </li>
              )
            })}
          </ul>
          <LoadMore more={more} onMore={showMore} remaining={remaining} />
        </>
      )}
    </div>
  )
}
