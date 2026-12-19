import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Bookmark, Briefcase, CheckCircle2, Clock, Search, Send } from 'lucide-react'
import { Button, EmptyState, PageHeader, SectionHeading, SkeletonRows, SkeletonTiles, StatGrid, StatTile, Surface } from '@/components/ds'
import { GAvatar } from '@/components/ui-kit'
import { OnboardingChecklist } from '@/components/OnboardingChecklist'
import { ActivityList, ReferralRow, firstName, greeting } from '@/components/dashboard/parts'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { profileUrl } from '@/data/constants'
import { recommendJobsForCandidate, type JobRecommendation } from '@/lib/v2/matching'
import { HIDDEN } from '@/config/features'

const ACTIVE = new Set(['requested', 'under_review'])
const ACCEPTED = new Set(['accepted', 'referral_submitted', 'application_submitted', 'closed'])

export default function StudentDashboard() {
  const { visibleProfessionals: professionals, student, bookmarks, requests, activity, loading } = useApp()
  const { user } = useAuth()
  const onboarding = useOnboardingData()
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

  return (
    <div className="space-y-8">
      <PageHeader
        title={name ? `${greeting()}, ${name}` : greeting()}
        description={
          stats.active > 0
            ? `${stats.active} request${stats.active === 1 ? '' : 's'} waiting on a professional.`
            : 'Find someone at a company you want to join and ask for a referral.'
        }
        actions={<>
          {!HIDDEN.jobBoard && (
            <>
              <Button asChild variant="ghost">
                <Link to="/job-seeker/applications">Applications</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/job-seeker/browse-jobs">Browse jobs</Link>
              </Button>
            </>
          )}
          <Button asChild>
            <Link to="/job-seeker/professionals"><Search className="size-4" aria-hidden /> Find professionals</Link>
          </Button>
        </>}
      />

      <OnboardingChecklist role="student" data={onboarding.data} />

      {loading ? (
        <SkeletonTiles count={4} />
      ) : (
        <StatGrid>
          <StatTile label="Requests sent" value={stats.total} icon={Send} href="/job-seeker/referrals" />
          <StatTile label="Waiting" value={stats.active} icon={Clock} hint="Requested or in review" />
          <StatTile label="Accepted" value={stats.accepted} icon={CheckCircle2} />
          <StatTile
            label="Acceptance rate"
            value={stats.rate === null ? '—' : `${stats.rate}%`}
            hint={stats.rate === null ? 'Shows after your first answer' : 'Of answered requests'}
          />
        </StatGrid>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          {needsAttention.length > 0 && (
            <Surface as="section" tone="accent" aria-labelledby="attention-title">
              <SectionHeading title={<span id="attention-title">Your move</span>} description="Your referral is in. Apply on the company site, then mark it as applied." />
              <ul className="mt-2 divide-y divide-[hsl(var(--surface-border))]">
                {needsAttention.slice(0, 3).map((r) => (
                  <ReferralRow key={r.id} r={r} actor="requester" otherName={proName(r.professionalId, r.professionalName)} otherId={r.professionalId} href="/job-seeker/referrals" />
                ))}
              </ul>
            </Surface>
          )}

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
