import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Briefcase, Pause, Play, Plus, Search, Star } from 'lucide-react'
import { toast } from 'sonner'
import { LazyBar, LazyBarChart, LazyCartesianGrid, LazyResponsiveContainer, LazyTooltip, LazyXAxis, LazyYAxis } from '@/components/Charts'
import { Button, EmptyState, SectionHeading, SkeletonRows, StatusBadge, Surface } from '@/components/ds'
import { GAvatar } from '@/components/ui-kit'
import { CompanyTeam } from '@/components/CompanyTeam'
import { OnboardingChecklist } from '@/components/OnboardingChecklist'
import { ActivityList, greeting } from '@/components/dashboard/parts'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { getPresetRange, type DateRange } from '@/components/analytics/DateRangeSelector'
import { useFilteredRecruiterWeekly, hasData } from '@/hooks/useAnalytics'
import { profileUrl, type Job } from '@/data/constants'
import { supabase } from '@/lib/supabase'
import { selectIn } from '@/lib/chunkedIn'
import { pipelineCounts } from '@/lib/recruiterPipeline'

const JOB_STATUS: Record<Job['stage'], 'active' | 'paused' | 'draft' | 'closed'> = {
  Active: 'active',
  Paused: 'paused',
  Draft: 'draft',
  Closed: 'closed',
}

function ChartTip({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number }>; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="surface-raised px-3 py-2 text-xs">
      {label && <div className="mb-1 font-medium">{label}</div>}
      {payload.map((p) => <div key={p.name} className="text-muted-foreground">{p.name}: <span className="font-mono tabular-nums text-foreground">{p.value}</span></div>)}
    </div>
  )
}

function Funnel({ data }: { data: { stage: string; value: number }[] }) {
  const max = Math.max(1, data[0]?.value ?? 0)
  return (
    <ol className="space-y-2.5">
      {data.map((s) => (
        <li key={s.stage} className="grid grid-cols-[80px_1fr_40px] items-center gap-3 text-[13px]">
          <span className="text-muted-foreground">{s.stage}</span>
          <span className="h-1 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-primary" style={{ width: `${(s.value / max) * 100}%` }} />
          </span>
          <span className="text-right font-mono font-medium tabular-nums">{s.value}</span>
        </li>
      ))}
    </ol>
  )
}

export default function RecruiterDashboard() {
  const { jobs, candidates, savedCandidates, activity, loading, updateJob } = useApp()
  const { user } = useAuth()
  const [company, setCompany] = useState<string>('')
  const [companyLoaded, setCompanyLoaded] = useState(false)
  const [teamCompanyId, setTeamCompanyId] = useState<string | null>(null)
  const [funnel, setFunnel] = useState<{ stage: string; value: number }[] | null>(null)
  const [busyJob, setBusyJob] = useState<string | null>(null)
  const [range] = useState<DateRange>(() => {
    const { from, to } = getPresetRange('3m')
    return { preset: '3m', from, to }
  })
  const weekly = useFilteredRecruiterWeekly(range)

  const myJobs = useMemo(() => jobs.filter((j) => j.recruiterId === user?.id), [jobs, user?.id])
  const myJobIds = useMemo(() => myJobs.map((j) => j.id).join(','), [myJobs])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    void supabase.rpc('claim_company').then(({ data, error }) => {
      if (!cancelled && !error && typeof data === 'string') setTeamCompanyId(data)
    })
    void supabase
      .from('profiles_recruiter')
      .select('company_name')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return
        setCompany(data?.company_name ?? '')
        setCompanyLoaded(true)
      })
    return () => { cancelled = true }
  }, [user])

  useEffect(() => {
    if (loading) return
    const ids = myJobIds ? myJobIds.split(',') : []
    if (ids.length === 0) {
      setFunnel(pipelineCounts([]))
      return
    }
    let cancelled = false
    selectIn<{ status: string; submitted_at: string }>(ids, (chunk) =>
      supabase.from('applications').select('status, submitted_at').in('job_id', chunk).is('deleted_at', null),
    ).then(({ data, error }) => {
      if (cancelled) return
      if (error) {
        setFunnel(pipelineCounts([]))
        toast.error('Couldn’t load your hiring funnel.')
        return
      }
      setFunnel(pipelineCounts(data))
    })
    return () => { cancelled = true }
  }, [myJobIds, loading])

  const togglePause = async (j: Job) => {
    setBusyJob(j.id)
    const next = j.stage === 'Active' ? 'Paused' : 'Active'
    try {
      if (await updateJob(j.id, { stage: next }, { silent: true })) toast.success(next === 'Paused' ? 'Job paused' : 'Job resumed')
      else toast.error('Couldn’t update the job. Try again.')
    } finally {
      setBusyJob(null)
    }
  }

  const live = myJobs.filter((j) => j.stage === 'Active' || j.stage === 'Paused')
  const active = myJobs.filter((j) => j.stage === 'Active').length
  const applicants = myJobs.reduce((a, j) => a + (j.applicants || 0), 0)
  const viaReferral = myJobs.reduce((a, j) => a + (j.referrals || 0), 0)
  const saved = candidates.filter((c) => savedCandidates.includes(c.id)).slice(0, 4)
  const statItems: { label: string; value: string | number; href?: string; hint?: string }[] = [
    { label: 'Open jobs', value: active, href: '/recruiter/jobs' },
    { label: 'Applications', value: applicants, hint: 'Across your jobs' },
    { label: 'Via referral', value: viaReferral },
    { label: 'Hired', value: funnel ? funnel[4].value : '—' },
  ]
  const next = active === 0
    ? {
        title: myJobs.length === 0 ? 'Post your first job' : 'Open a job for applications',
        body: 'Post a role and professionals can refer candidates to it.',
        to: '/recruiter/jobs',
        label: 'Post a job',
        icon: Plus,
      }
    : applicants > 0
      ? {
          title: `${applicants} application${applicants === 1 ? '' : 's'} across your jobs`,
          body: 'Open a job to read who applied and who was referred.',
          to: '/recruiter/jobs',
          label: 'Review applications',
          icon: Briefcase,
        }
      : {
          title: 'Find candidates for your open jobs',
          body: 'Save candidates from Find talent to keep track of them.',
          to: '/recruiter/talent',
          label: 'Find talent',
          icon: Search,
        }
  const NextIcon = next.icon

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div className="min-w-0">
          <h1 className="font-display text-[25px] font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]">{company ? `${greeting()} · ${company}` : greeting()}</h1>
          <p className="mt-1 text-muted-foreground">
            {active > 0 ? `${active} job${active === 1 ? '' : 's'} open for applications.` : 'Post a job to start receiving referred candidates.'}
          </p>
        </div>
        {!loading && (
          <dl className="grid w-full grid-cols-4 divide-x divide-[hsl(var(--surface-border))] rounded-card border border-[hsl(var(--surface-border))] bg-card py-3 sm:flex sm:w-auto sm:justify-start sm:gap-7 sm:divide-x-0 sm:border-0 sm:bg-transparent sm:p-0">
            {statItems.map((s) => (
              <div key={s.label} className="flex min-w-0 flex-col-reverse px-1 text-center sm:px-0" title={s.hint}>
                <dt className="truncate text-xs text-muted-foreground">{s.label}</dt>
                <dd className="font-mono text-xl font-semibold tabular-nums">
                  {s.href ? <Link to={s.href} className="tap-target focus-ring rounded hover:text-primary" aria-label={`${s.value} open jobs. Manage jobs`}>{s.value}</Link> : s.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </header>

      <section className="next-panel" aria-labelledby="next-title">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider opacity-70">Your next step</p>
          <h2 id="next-title" className="mt-1 font-display text-[19px] font-semibold leading-snug tracking-tight">{next.title}</h2>
          <p className="mt-1 text-sm opacity-75">{next.body}</p>
        </div>
        <Link to={next.to} className="tap-target next-panel-btn focus-ring">
          <NextIcon className="size-4" aria-hidden />
          {next.label}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Surface as="section" aria-labelledby="jobs-title">
            <SectionHeading
              title={<span id="jobs-title">Your jobs</span>}
              action={
                <span className="flex items-center gap-4">
                  <Link to="/recruiter/jobs" className="focus-ring inline-flex min-h-10 items-center gap-1 rounded text-sm text-primary hover:underline sm:min-h-0"><Plus className="size-3.5" aria-hidden /> Post a job</Link>
                  {myJobs.length > 0 && <Link to="/recruiter/jobs" className="focus-ring inline-flex min-h-10 items-center gap-1 rounded text-sm text-primary hover:underline sm:min-h-0">Manage <ArrowRight className="size-3.5" aria-hidden /></Link>}
                </span>
              }
            />
            {loading ? (
              <SkeletonRows rows={3} className="mt-4" />
            ) : live.length === 0 ? (
              <EmptyState
                compact
                icon={Briefcase}
                title="No open jobs"
                description="Post a role and professionals can refer candidates to it."
                action={<Button asChild variant="secondary" size="sm"><Link to="/recruiter/jobs">Post a job</Link></Button>}
              />
            ) : (
              <ul className="mt-1 divide-y divide-[hsl(var(--surface-border))]">
                {live.slice(0, 6).map((j) => (
                  <li key={j.id} className="flex items-center gap-3 py-1.5">
                    <Link to={`/jobs/${j.id}`} className="tap-target focus-ring -mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[hsl(var(--surface-hover))]">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted"><Briefcase className="size-4 text-muted-foreground" aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold">{j.title}</span>
                          <StatusBadge status={JOB_STATUS[j.stage]} size="sm" />
                        </span>
                        <span className="mt-0.5 block truncate text-[13px] tabular-nums text-muted-foreground">
                          {[j.location, j.type].filter(Boolean).join(' · ')} · {j.applicants} applied · {j.referrals} referred
                        </span>
                      </span>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => togglePause(j)}
                      loading={busyJob === j.id}
                      className="h-10 min-w-10 shrink-0 sm:h-9"
                      aria-label={j.stage === 'Active' ? `Pause ${j.title}` : `Resume ${j.title}`}
                    >
                      {j.stage === 'Active' ? <Pause className="size-3.5" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
                      <span className="hidden sm:inline">{j.stage === 'Active' ? 'Pause' : 'Resume'}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Surface>

          <div className="grid gap-6 md:grid-cols-2">
            <Surface as="section" aria-labelledby="funnel-title">
              <SectionHeading title={<span id="funnel-title">Hiring funnel</span>} description="All applications to your jobs" />
              <div className="mt-4">
                {funnel === null ? <SkeletonRows rows={5} /> : funnel[0].value === 0 ? (
                  <p className="text-sm text-muted-foreground">Shows once candidates apply.</p>
                ) : <Funnel data={funnel} />}
              </div>
            </Surface>

            <Surface as="section" aria-labelledby="weekly-title">
              <SectionHeading title={<span id="weekly-title">Applications by week</span>} description="Last 3 months" />
              <div className="mt-4">
                {hasData(weekly) ? (
                  <div className="h-[190px]">
                    <LazyResponsiveContainer width="100%" height={190}>
                      <LazyBarChart data={weekly} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                        <LazyCartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                        <LazyXAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                        <LazyYAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }} />
                        <LazyTooltip content={<ChartTip />} cursor={{ fill: 'hsl(var(--muted))' }} />
                        <LazyBar dataKey="applications" name="Applications" radius={[3, 3, 0, 0]} fill="hsl(var(--primary))" />
                        <LazyBar dataKey="hires" name="Hired" radius={[3, 3, 0, 0]} fill="hsl(var(--success))" />
                      </LazyBarChart>
                    </LazyResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No applications in the last 3 months.</p>
                )}
              </div>
            </Surface>
          </div>

          {companyLoaded && <OnboardingChecklist role="recruiter" data={{ company, jobCount: myJobs.length }} />}

          {teamCompanyId && user && <CompanyTeam companyId={teamCompanyId} currentUserId={user.id} />}
        </div>

        <div className="space-y-6">
          <Surface as="section" aria-labelledby="saved-title">
            <SectionHeading
              title={<span id="saved-title">Saved candidates</span>}
              action={<Link to="/recruiter/talent" className="focus-ring inline-flex min-h-10 items-center rounded text-sm text-primary hover:underline sm:min-h-0">Find talent</Link>}
            />
            {saved.length === 0 ? (
              <EmptyState compact icon={Star} title="Nothing saved" description="Save candidates from Find talent to keep track of them." />
            ) : (
              <ul className="mt-2 space-y-1">
                {saved.map((c) => (
                  <li key={c.id}>
                    <Link to={profileUrl('job-seeker', c.id, c.slug)} className="tap-target focus-ring -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[hsl(var(--surface-hover))]">
                      <GAvatar name={c.name} userId={c.id} className="size-8 text-xs" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{c.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{[c.role, c.exp ? `${c.exp} yrs` : ''].filter(Boolean).join(' · ')}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Surface>

          <Surface as="section" aria-labelledby="activity-title">
            <SectionHeading title={<span id="activity-title">Recent activity</span>} />
            {activity.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Applications and team updates show up here.</p>
            ) : (
              <div className="mt-4"><ActivityList items={activity} /></div>
            )}
          </Surface>
        </div>
      </div>
    </div>
  )
}
