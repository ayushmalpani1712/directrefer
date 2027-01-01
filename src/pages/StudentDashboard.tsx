import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { MIN_SAMPLE } from '@/lib/honesty'
import { Bookmark, Briefcase, ChevronRight, Send } from 'lucide-react'
import { Button, Surface } from '@/components/ds'
import { Chip, GAvatar } from '@/components/ui-kit'
import { OnboardingChecklist } from '@/components/OnboardingChecklist'
import { CanYouRefer } from '@/components/CanYouRefer'
import { DashColumns, DashHeader, DashPanel, NextStep, PanelEmpty, PanelLink, PanelSkeleton, ROW, ROW_STILL, ReferralRow, RowText, firstName, greeting } from '@/components/dashboard/parts'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { useBusy } from '@/hooks/useBusy'
import { useFindMe } from '@/hooks/useFindMe'
import { profileUrl } from '@/data/constants'
import { recommendJobsForCandidate, type JobRecommendation } from '@/lib/v2/matching'
import { HIDDEN } from '@/config/features'

const ACTIVE = new Set(['requested', 'under_review'])
const ACCEPTED = new Set(['accepted', 'referral_submitted', 'application_submitted', 'interviewing', 'hired', 'not_selected', 'closed'])

export default function StudentDashboard({ tabs }: { tabs?: ReactNode }) {
  const { visibleProfessionals: professionals, student, bookmarks, requests, loading } = useApp()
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
      rate: decided.length >= MIN_SAMPLE ? Math.round((accepted / decided.length) * 100) : null,
    }
  }, [mine])

  const proName = (id: string, fallback?: string) => professionals.find((p) => p.id === id)?.name ?? fallback ?? ''
  const saved = professionals.filter((p) => bookmarks.includes(p.id)).slice(0, 4)
  const name = firstName(student.name)
  const needsAttention = mine.filter((r) => r.status === 'referral_submitted')
  const asked = new Set(mine.map((r) => r.professionalId))
  const suggestions = professionals.filter((p) => !asked.has(p.id) && p.id !== user?.id).slice(0, 3)
  const step = needsAttention[0]
  const statItems = [
    { label: 'Sent', value: stats.total },
    { label: 'Waiting', value: stats.active },
    { label: 'Accepted', value: stats.accepted },
    ...(stats.rate === null ? [] : [{ label: 'Accept rate', value: `${stats.rate}%` }]),
  ]

  return (
    <div className="space-y-5">
      <DashHeader
        title={name ? `${greeting()}, ${name}` : greeting()}
        line={stats.active > 0
          ? `${stats.active} request${stats.active === 1 ? '' : 's'} waiting on a professional.`
          : 'Find someone at a company you want to join and ask for a referral.'}
        stats={statItems}
        tabs={tabs}
      />

      {findMe.needsAnswer && (
        <Surface className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-semibold">Professionals cannot find you yet</h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">Your profile is hidden from them. Turn this on so professionals and recruiters can see it and offer you a referral. You can turn it off any time in My Profile.</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" loading={findBusy.busy} onClick={() => findBusy.run(async () => { await findMe.turnOn() })}>Let them find me</Button>
            <Button variant="ghost" onClick={findMe.decline}>Not now</Button>
          </div>
        </Surface>
      )}

      <CanYouRefer />

      {step ? (
        <NextStep title={`You were referred for ${step.role || 'a role'}`} body="Apply on the company site with the referral, then mark it as applied here." to="/app/referrals" label="Mark as applied" done={4} />
      ) : (
        <NextStep title={mine.length === 0 ? 'Send your first referral request' : 'Ask one more professional'} body="Search by company, pick someone open to referrals, and send one short request." to="/app/professionals" label="Find professionals" />
      )}

      <DashColumns
        main={
          <>
            <DashPanel title="Your referrals" action={mine.length > 0 ? <PanelLink to="/app/referrals">View all</PanelLink> : undefined}>
              {loading ? (
                <PanelSkeleton rows={4} />
              ) : mine.length === 0 ? (
                <PanelEmpty
                  icon={Send}
                  title="No requests yet"
                  description="Browse professionals at companies you like and send your first request."
                  action={<Button asChild variant="secondary" size="sm"><Link to="/app/professionals">Find professionals</Link></Button>}
                />
              ) : (
                <ul>
                  {mine.slice(0, 5).map((r) => (
                    <ReferralRow key={r.id} r={r} actor="requester" otherName={proName(r.professionalId, r.professionalName)} otherId={r.professionalId} href="/app/referrals" />
                  ))}
                </ul>
              )}
            </DashPanel>

            {!loading && suggestions.length > 0 && (
              <DashPanel title="People you could ask next" action={<PanelLink to="/app/professionals">See all</PanelLink>}>
                <ul>
                  {suggestions.map((p) => (
                    <li key={p.id} className={ROW_STILL}>
                      <Link to={profileUrl('professional', p.id, p.slug)} viewTransition className="focus-ring flex min-w-0 flex-1 items-center gap-3.5 rounded-md">
                        <GAvatar name={p.name} userId={p.id} className="size-9 text-[13px]" />
                        <RowText title={p.name} text={[p.designation, p.company].filter(Boolean).join(' at ') || p.skills.slice(0, 3).join(', ') || 'Open to referrals'} />
                      </Link>
                      <Button asChild variant="secondary" size="sm" className="shrink-0">
                        <Link to={`/app/request-referral/${p.id}`} aria-label={`Ask ${p.name}`}>Ask</Link>
                      </Button>
                    </li>
                  ))}
                </ul>
              </DashPanel>
            )}

            {!HIDDEN.jobBoard && (
              <DashPanel title="Jobs that match your skills" action={<PanelLink to="/app/browse-jobs">Browse jobs</PanelLink>}>
                {jobRecs === null ? (
                  <PanelSkeleton />
                ) : jobRecs.length === 0 ? (
                  <PanelEmpty icon={Briefcase} title="No matches yet" description="Add skills to your profile to see jobs that fit." />
                ) : (
                  <ul>
                    {jobRecs.map((j) => (
                      <li key={j.job_id}>
                        <Link to={`/jobs/${j.job_id}`} viewTransition className={ROW}>
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-v3-raised"><Briefcase className="size-[18px] text-v3-ink-2" strokeWidth={1.75} aria-hidden /></span>
                          <RowText title={j.title} text={[j.company, j.location].filter(Boolean).join(', ')} />
                          {j.matching_skills.length > 0 && <Chip>{j.matching_skills.length} matching skill{j.matching_skills.length === 1 ? '' : 's'}</Chip>}
                          <ChevronRight className="hidden size-[18px] shrink-0 text-v3-field sm:block" strokeWidth={1.75} aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </DashPanel>
            )}
          </>
        }
        side={
          <>
            <OnboardingChecklist role="student" data={onboarding.seekerData} />
            <DashPanel title="Saved professionals" action={saved.length > 0 && !HIDDEN.jobBoard ? <PanelLink to="/app/bookmarks">All</PanelLink> : undefined}>
              {saved.length === 0 ? (
                <PanelEmpty icon={Bookmark} title="Nothing saved" description="Save professionals to come back to them." />
              ) : (
                <ul>
                  {saved.map((p) => (
                    <li key={p.id}>
                      <Link to={profileUrl('professional', p.id, p.slug)} viewTransition className={ROW}>
                        <GAvatar name={p.name} userId={p.id} className="size-7 text-xs" />
                        <RowText title={p.name} text={[p.designation, p.company].filter(Boolean).join(' at ')} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </DashPanel>
          </>
        }
      />
    </div>
  )
}
