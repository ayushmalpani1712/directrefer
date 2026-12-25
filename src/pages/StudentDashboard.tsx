import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Bookmark, Briefcase, Search, Send } from 'lucide-react'
import { Button, EmptyState, SectionHeading, SkeletonRows, Surface } from '@/components/ds'
import { GAvatar } from '@/components/ui-kit'
import { OnboardingChecklist } from '@/components/OnboardingChecklist'
import { ActivityList, ReferralRow, firstName, greeting } from '@/components/dashboard/parts'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { useBusy } from '@/hooks/useBusy'
import { useFindMe } from '@/hooks/useFindMe'
import { profileUrl } from '@/data/constants'
import { recommendJobsForCandidate, type JobRecommendation } from '@/lib/v2/matching'
import { HIDDEN } from '@/config/features'

const ACTIVE = new Set(['requested', 'under_review'])
const ACCEPTED = new Set(['accepted', 'referral_submitted', 'application_submitted', 'closed'])

export default function StudentDashboard() {
  const { visibleProfessionals: professionals, student, bookmarks, requests, activity, loading } = useApp()
  const { user } = useAuth()
  const onboarding = useOnboardingData()
  const findMe = useFindMe()
  const findBusy = useBusy()
  const [jobRecs, setJobRecs] = useState<JobRecommendation[] | null>(null)

  useEffect(() => {
    if (!user?.id || HIDDEN.jobBoard) return
    let alive = true
    recommendJobsForCandidate(user.id, 5)
      .then((r) => { if (alive) setJobRecs(r) })
      .catch(() => { if (alive) setJobRecs([]) })
    return () => { alive = false }
  }, [user?.id])

  const mine = useMemo(() => requests.filter((r) => r.requesterId === user?.id), [requests, user?.id])
  const stats = useMemo(() => {
    const decided = mine.filter((r) => r.status !== 'requested' && r.status !== 'under_review' && r.status !== 'withdrawn' && r.status !== 'expired')
    const accepted = mine.filter((r) => ACCEPTED.has(r.status)).length
    return {
      total: mine.length,
      active: mine.filter((r) => ACTIVE.has(r.status)).length,
      accepted,
      rate: decided.length > 0 ? Math.round((accepted / decided.length) * 100) : null,
    }
  }, [mine])

  const proName = (id: string, fallback?: string) => professionals.find((p) => p.id === id)?.name ?? fallback ?? ''
  const saved = professionals.filter((p) => bookmarks.includes(p.id)).slice(0, 4)
  const name = firstName(student.name)
  const needsAttention = mine.filter((r) => r.status === 'referral_submitted')
  const asked = new Set(mine.map((r) => r.professionalId))
  const suggestions = professionals.filter((p) => !asked.has(p.id) && p.id !== user?.id).slice(0, 3)
  const step = needsAttention[0]
  const statItems: [string, string | number][] = [
    ['Sent', stats.total],
    ['Waiting', stats.active],
    ['Accepted', stats.accepted],
    ['Accept rate', stats.rate === null ? '—' : `${stats.rate}%`],
  ]

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div className="min-w-0">
          <h1 className="font-display text-[25px] font-semibold leading-tight tracking-tight">{name ? `${greeting()}, ${name}` : greeting()}</h1>
          <p className="mt-1 text-muted-foreground">
            {stats.active > 0
              ? `${stats.active} request${stats.active === 1 ? '' : 's'} waiting on a professional.`
              : 'Find someone at a company you want to join and ask for a referral.'}
          </p>
        </div>
        {!loading && (
          <dl className="flex w-full justify-between gap-7 rounded-card border border-[hsl(var(--surface-border))] bg-card px-5 py-3 sm:w-auto sm:justify-start sm:border-0 sm:bg-transparent sm:p-0">
            {statItems.map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse text-center">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-mono text-xl font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>

      {findMe.needsAnswer && (
        <Surface className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold">Professionals cannot find you yet</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Your profile is hidden from them. Turn this on so professionals and recruiters can see it and offer you a referral. You can turn it off any time in My Profile.</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button loading={findBusy.busy} onClick={() => findBusy.run(async () => { await findMe.turnOn() })}>Let them find me</Button>
            <Button variant="ghost" onClick={findMe.decline}>Not now</Button>
          </div>
        </Surface>
      )}

      <section className="next-panel" aria-labelledby="next-title">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider opacity-70">Your next step</p>
          <h2 id="next-title" className="mt-1 font-display text-[19px] font-semibold leading-snug tracking-tight">
            {step ? `You were referred for ${step.role || 'a role'}` : mine.length === 0 ? 'Send your first referral request' : 'Ask one more professional'}
          </h2>
          <p className="mt-1 text-sm opacity-75">
            {step
              ? 'Apply on the company site with the referral, then mark it as applied here.'
              : 'Search by company, pick someone open to referrals, and send one short request.'}
          </p>
        </div>
        <Link to={step ? '/job-seeker/referrals' : '/job-seeker/professionals'} className="next-panel-btn focus-ring">
          {step ? 'Mark as applied' : <><Search className="size-4" aria-hidden /> Find professionals</>}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Surface as="section" aria-labelledby="referrals-title">
            <SectionHeading
              title={<span id="referrals-title">Your referrals</span>}
              action={mine.length > 0 ? <Link to="/job-seeker/referrals" className="focus-ring inline-flex items-center gap-1 rounded text-sm text-primary hover:underline">View all <ArrowRight className="size-3.5" aria-hidden /></Link> : undefined}
            />
            {loading ? (
              <SkeletonRows rows={4} className="mt-4" />
            ) : mine.length === 0 ? (
              <EmptyState
                compact
                icon={Send}
                title="No requests yet"
                description="Browse professionals at companies you like and send your first request."
                action={<Button asChild variant="secondary" size="sm"><Link to="/job-seeker/professionals">Find professionals</Link></Button>}
              />
            ) : (
              <ul className="mt-2 divide-y divide-[hsl(var(--surface-border))]">
                {mine.slice(0, 5).map((r) => (
                  <ReferralRow key={r.id} r={r} actor="requester" otherName={proName(r.professionalId, r.professionalName)} otherId={r.professionalId} href="/job-seeker/referrals" />
                ))}
              </ul>
            )}
          </Surface>

          <OnboardingChecklist role="student" data={onboarding.data} />

          {!loading && suggestions.length > 0 && (
            <Surface as="section" aria-labelledby="suggest-title">
              <SectionHeading
                title={<span id="suggest-title">People you could ask next</span>}
                action={<Link to="/job-seeker/professionals" className="focus-ring inline-flex items-center gap-1 rounded text-sm text-primary hover:underline">See all <ArrowRight className="size-3.5" aria-hidden /></Link>}
              />
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {suggestions.map((p) => (
                  <li key={p.id} className="flex flex-col gap-3 rounded-xl border border-[hsl(var(--surface-border))] p-3.5">
                    <Link to={profileUrl('professional', p.id, p.slug)} className="focus-ring flex items-center gap-3 rounded-lg">
                      <GAvatar name={p.name} userId={p.id} className="size-10 text-xs" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{p.name}</span>
                        <span className="block truncate text-[13px] text-muted-foreground">{[p.designation, p.company].filter(Boolean).join(' at ')}</span>
                      </span>
                    </Link>
                    <span className="block min-h-5 truncate text-xs text-muted-foreground">{p.skills.slice(0, 3).join(", ")}</span>
                    <Button asChild variant="secondary" size="sm" className="mt-auto w-full">
                      <Link to={`/job-seeker/request-referral/${p.id}`}>Request</Link>
                    </Button>
                  </li>
                ))}
              </ul>
            </Surface>
          )}

          {!HIDDEN.jobBoard && <Surface as="section" aria-labelledby="jobs-title">
            <SectionHeading
              title={<span id="jobs-title">Jobs that match your skills</span>}
              action={<Link to="/job-seeker/browse-jobs" className="focus-ring inline-flex items-center gap-1 rounded text-sm text-primary hover:underline">Browse jobs <ArrowRight className="size-3.5" aria-hidden /></Link>}
            />
            {jobRecs === null ? (
              <SkeletonRows rows={3} className="mt-4" />
            ) : jobRecs.length === 0 ? (
              <EmptyState compact icon={Briefcase} title="No matches yet" description="Add skills to your profile to see jobs that fit." />
            ) : (
              <ul className="mt-2 divide-y divide-[hsl(var(--surface-border))]">
                {jobRecs.map((j) => (
                  <li key={j.job_id}>
                    <Link to={`/jobs/${j.job_id}`} className="focus-ring -mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-[hsl(var(--surface-hover))]">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"><Briefcase className="size-4 text-muted-foreground" aria-hidden /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{j.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">{[j.company, j.location].filter(Boolean).join(' · ')}</span>
                      </span>
                      {j.matching_skills.length > 0 && (
                        <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">{j.matching_skills.length} matching skill{j.matching_skills.length === 1 ? '' : 's'}</span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Surface>}
        </div>

        <div className="space-y-6">
          <Surface as="section" aria-labelledby="saved-title">
            <SectionHeading
              title={<span id="saved-title">Saved professionals</span>}
              action={saved.length > 0 && !HIDDEN.jobBoard ? <Link to="/job-seeker/bookmarks" className="focus-ring rounded text-sm text-primary hover:underline">All</Link> : undefined}
            />
            {saved.length === 0 ? (
              <EmptyState compact icon={Bookmark} title="Nothing saved" description="Save professionals to come back to them." />
            ) : (
              <ul className="mt-2 space-y-1">
                {saved.map((p) => (
                  <li key={p.id}>
                    <Link to={profileUrl('professional', p.id, p.slug)} className="focus-ring -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[hsl(var(--surface-hover))]">
                      <GAvatar name={p.name} userId={p.id} className="size-8 text-xs" />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{[p.designation, p.company].filter(Boolean).join(' at ')}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Surface>

          <Surface as="section" aria-labelledby="activity-title">
            <SectionHeading
              title={<span id="activity-title">Recent activity</span>}
              action={activity.length > 0 && !HIDDEN.activityFeed ? <Link to="/job-seeker/activity" className="focus-ring rounded text-sm text-primary hover:underline">All</Link> : undefined}
            />
            {activity.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Updates on your requests show up here.</p>
            ) : (
              <div className="mt-4"><ActivityList items={activity} /></div>
            )}
          </Surface>
        </div>
      </div>
    </div>
  )
}
