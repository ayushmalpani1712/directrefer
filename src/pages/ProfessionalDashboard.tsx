import { ListingNotice } from '@/components/profile/ListingNotice'
import { useBusy } from '@/hooks/useBusy'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Copy, Github, Inbox, Linkedin, MessageSquare, Search, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, EmptyState, SectionHeading, SkeletonRows, Surface } from '@/components/ds'
import { GAvatar } from '@/components/ui-kit'
import { OnboardingChecklist } from '@/components/OnboardingChecklist'
import { TrustScoreHistory } from '@/components/TrustScoreHistory'
import { IncentiveTracker } from '@/components/IncentiveTracker'
import { ProRequestsChart } from '@/components/dashboard/ProRequestsChart'
import { ReferralRow, firstName, greeting } from '@/components/dashboard/parts'
import { useApp } from '@/context/AppContext'
import { DeclineDialog } from '@/components/DeclineDialog'
import { receivedCounts } from '@/lib/referralCounts'
import { useAuth } from '@/context/AuthContext'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { getMessagesPath, type ReferralRequest } from '@/data/constants'
import { HIDDEN } from '@/config/features'
import { generateInviteCode, fetchUserInviteStats, getInviteUrl } from '@/lib/invites'
import { onboardingFor } from '@/lib/onboarding'
import { profileLink } from '@/lib/safeHref'

const PENDING = new Set(['requested', 'under_review'])
const ACCEPTED = new Set(['accepted', 'referral_submitted', 'application_submitted', 'closed'])

function Capacity({ used, max }: { used: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0
  const left = Math.max(0, max - used)
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <h2 className="font-display text-base font-semibold tracking-tight">Referral slots this month</h2>
        <span className="font-mono text-[13px] tabular-nums text-muted-foreground"><span className="text-base font-semibold text-foreground">{used}</span> of {max} used</span>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={used} aria-label="Referral slots used">
        <div className={pct >= 80 ? 'h-full rounded-full bg-warning' : 'h-full rounded-full bg-primary'} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{left === 0 ? 'You’re at your limit. Change it in your profile.' : `${left} left`}</p>
    </div>
  )
}

function PendingRow({ r, onAccept, onDecline, busy }: { r: ReferralRequest; onAccept: () => void; onDecline: () => void; busy: boolean }) {
  return (
    <li className="flex flex-col gap-2 py-1.5 sm:flex-row sm:items-center sm:gap-3">
      <Link to="/app/requests" className="focus-ring -mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[hsl(var(--surface-hover))]">
        <GAvatar name={r.student || '?'} userId={r.requesterId} className="size-10 text-xs" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{r.student || 'Candidate'}</span>
          <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{r.role || 'Open role'} · {r.date}</span>
        </span>
      </Link>
      <div className="flex gap-2 pb-1.5 sm:shrink-0 sm:pb-0">
        <Button onClick={onAccept} loading={busy} className="h-10 flex-1 sm:h-9 sm:flex-none">Accept</Button>
        <Button variant="ghost" onClick={onDecline} disabled={busy} className="h-10 flex-1 sm:h-9 sm:flex-none">Decline</Button>
      </div>
    </li>
  )
}

export default function ProfessionalDashboard() {
  const { professionals, conversations, requests, setRequestStatus, student, loading, role, ownProfileLoaded } = useApp()
  const { user } = useAuth()
  const onboarding = useOnboardingData()
  const [inviteCode, setInviteCode] = useState<string | null>(null)
  const [inviteStats, setInviteStats] = useState<{ totalInvites: number; successfulSignups: number } | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [declineTarget, setDeclineTarget] = useState<ReferralRequest | null>(null)

  useEffect(() => {
    if (!user?.id) return
    fetchUserInviteStats(user.id).then(setInviteStats).catch(() => {})
  }, [user?.id])

  const me = professionals.find((p) => p.id === user?.id)
  const inbox = useMemo(() => requests.filter((r) => r.professionalId === user?.id), [requests, user?.id])
  const pending = inbox.filter((r) => PENDING.has(r.status))
  const toSubmit = inbox.filter((r) => r.status === 'accepted')
  const stats = useMemo(() => {
    const decided = inbox.filter((r) => !PENDING.has(r.status) && r.status !== 'withdrawn' && r.status !== 'expired')
    const accepted = inbox.filter((r) => ACCEPTED.has(r.status)).length
    return {
      accepted,
      submitted: receivedCounts(requests, user?.id).referred,
      rate: decided.length > 0 ? Math.round((accepted / decided.length) * 100) : null,
    }
  }, [inbox])

  const act = async (r: ReferralRequest, status: 'accepted' | 'declined', reason?: string) => {
    setBusyId(r.id)
    try {
      if (await setRequestStatus(r.id, status, reason)) {
        toast.success(status === 'accepted' ? `Accepted ${r.student || 'the request'}` : 'Request declined')
      }
    } finally {
      setBusyId(null)
    }
  }

  const inviting = useBusy()
  const generateInvite = () => inviting.run(async () => {
    if (!user?.id) return
    const code = await generateInviteCode(user.id)
    if (!code) {
      toast.error('Couldn’t create an invite link. Try again.')
      return
    }
    setInviteCode(code)
    fetchUserInviteStats(user.id).then(setInviteStats).catch(() => {})
  })

  const copyInvite = async () => {
    if (!inviteCode) return
    try {
      await navigator.clipboard.writeText(await getInviteUrl(inviteCode))
      toast.success('Invite link copied')
    } catch {
      toast.error('Couldn’t copy. Select the link and copy it manually.')
    }
  }

  const shareInvite = async () => {
    if (!inviteCode) return
    const url = await getInviteUrl(inviteCode)
    if (navigator.share) navigator.share({ title: 'Join DirectRefer', url }).catch(() => {})
    else copyInvite()
  }

  const name = firstName(me?.name || student.name)
  const linkedin = me?.linkedinUrl ? profileLink(me.linkedinUrl, 'linkedin') : ''
  const github = me?.githubUrl ? profileLink(me.githubUrl, 'github') : ''
  const linkClass = 'focus-ring inline-flex h-9 items-center gap-2 rounded-full border border-[hsl(var(--surface-border))] px-3.5 text-[13px] font-medium transition-colors hover:border-primary/40 hover:text-primary'
  const profileFacts = [
    me?.location ? { label: 'Location', value: me.location } : null,
    me && me.yearsExp > 0 ? { label: 'Experience', value: `${me.yearsExp} year${me.yearsExp === 1 ? '' : 's'}` } : null,
    me?.industry ? { label: 'Department', value: me.industry } : null,
    me ? { label: 'Referrals', value: me.openForReferrals ? 'Open to requests' : 'Paused' } : null,
  ].filter((f): f is { label: string; value: string } => f !== null)
  const messagesPath = getMessagesPath(role)
  const shownAbove = new Set([...pending.slice(0, 5), ...toSubmit.slice(0, 5)].map((r) => r.id))
  const earlier = inbox.filter((r) => !shownAbove.has(r.id))
  const setupNext = onboarding.loaded ? onboardingFor('professional', onboarding.workData).next : undefined
  const statItems: { label: string; value: string | number; href?: string; hint?: string }[] = [
    { label: 'Waiting', value: pending.length, href: '/app/requests', hint: 'Waiting on you' },
    { label: 'Accepted', value: stats.accepted },
    { label: 'Submitted', value: stats.submitted, hint: 'Referrals submitted' },
    { label: 'Accept rate', value: stats.rate === null ? '—' : `${stats.rate}%`, hint: stats.rate === null ? 'Shows after your first answer' : 'Of answered requests' },
  ]
  const next = pending.length > 0
    ? {
        title: `${pending.length} request${pending.length === 1 ? ' is' : 's are'} waiting for your answer`,
        body: 'Read each one, then accept or decline. Candidates are told either way.',
        to: '/app/requests',
        label: 'Review requests',
      }
    : toSubmit.length > 0
      ? {
          title: `Submit ${toSubmit.length} accepted referral${toSubmit.length === 1 ? '' : 's'}`,
          body: 'You accepted these. Submit them in your company’s referral system.',
          to: '/app/requests',
          label: 'Open referral requests',
        }
      : setupNext
        ? { title: setupNext.label, body: setupNext.hint, to: setupNext.href, label: 'Open profile' }
        : HIDDEN.talentSearch
          ? { title: 'You’re all caught up', body: 'New requests from candidates show up here.', to: '/app/requests', label: 'Referral requests' }
          : { title: 'Find people to refer', body: 'Browse candidates who are open to work.', to: '/app/talent', label: 'Find candidates' }

  return (
    <div className="space-y-8">
      {me && role === 'individual' && <ListingNotice company={me.company} designation={me.designation} ready={ownProfileLoaded && !loading} linkToProfile />}
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div className="min-w-0">
          <h1 className="font-display text-[25px] font-semibold leading-tight tracking-tight">{name ? `${greeting()}, ${name}` : greeting()}</h1>
          <p className="mt-1 text-muted-foreground">
            {pending.length > 0
              ? `${pending.length} request${pending.length === 1 ? '' : 's'} waiting for your answer.`
              : 'No requests waiting. Browse candidates you could refer.'}
          </p>
        </div>
          <dl className="grid w-full grid-cols-4 divide-x divide-[hsl(var(--surface-border))] rounded-card border border-[hsl(var(--surface-border))] bg-card py-3 sm:flex sm:w-auto sm:justify-start sm:gap-7 sm:divide-x-0 sm:border-0 sm:bg-transparent sm:p-0">
          {statItems.map((s) => (
            <div key={s.label} className="flex min-w-0 flex-col-reverse px-1 text-center sm:px-0" title={s.hint}>
              <dt className="truncate text-xs text-muted-foreground">{s.label}</dt>
              <dd className="font-mono text-xl font-semibold tabular-nums">
                {s.href ? <Link to={s.href} className="focus-ring rounded hover:text-primary" aria-label={`${s.value} waiting on you. Open referral requests`}>{s.value}</Link> : s.value}
              </dd>
            </div>
          ))}
        </dl>
      </header>

      <section className="next-panel" aria-labelledby="next-title">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider opacity-70">Your next step</p>
          <h2 id="next-title" className="mt-1 font-display text-[19px] font-semibold leading-snug tracking-tight">{next.title}</h2>
          <p className="mt-1 text-sm opacity-75">{next.body}</p>
        </div>
        <Link to={next.to} className="next-panel-btn focus-ring">
          {next.to === '/app/talent' ? <Search className="size-4" aria-hidden /> : next.to === '/app/requests' ? <Inbox className="size-4" aria-hidden /> : null}
          {next.label}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Surface as="section" aria-labelledby="pending-title">
            <SectionHeading
              title={<span id="pending-title">Waiting for your answer</span>}
              action={<Link to="/app/requests" className="focus-ring inline-flex min-h-10 items-center gap-1 rounded text-sm text-primary hover:underline sm:min-h-0">{inbox.length > 0 ? 'Open inbox' : 'Referral requests'} <ArrowRight className="size-3.5" aria-hidden /></Link>}
            />
            {loading ? (
              <SkeletonRows rows={3} className="mt-4" />
            ) : pending.length === 0 ? (
              <EmptyState
                compact
                icon={Inbox}
                title="You’re all caught up"
                description="New requests from candidates show up here."
                action={HIDDEN.talentSearch ? undefined : <Button asChild variant="secondary" size="sm"><Link to="/app/talent">Find candidates</Link></Button>}
              />
            ) : (
              <ul className="mt-1 divide-y divide-[hsl(var(--surface-border))]">
                {pending.slice(0, 5).map((r) => (
                  <PendingRow key={r.id} r={r} busy={busyId === r.id} onAccept={() => act(r, 'accepted')} onDecline={() => setDeclineTarget(r)} />
                ))}
              </ul>
            )}
          </Surface>

          {toSubmit.length > 0 && (
            <Surface as="section" aria-labelledby="submit-title">
              <SectionHeading title={<span id="submit-title">Ready to submit</span>} description="You accepted these. Submit them in your company’s referral system." />
              <ul className="mt-2 divide-y divide-[hsl(var(--surface-border))]">
                {toSubmit.slice(0, 5).map((r) => (
                  <ReferralRow key={r.id} r={r} actor="professional" otherName={r.student} otherId={r.requesterId} href="/app/requests" />
                ))}
              </ul>
            </Surface>
          )}

          <OnboardingChecklist role="professional" data={onboarding.workData} />

          {(inbox.length === 0 || earlier.length > 0) && <Surface as="section" aria-labelledby="recent-title">
            <SectionHeading title={<span id="recent-title">{inbox.length === 0 ? 'Recent requests' : 'Earlier requests'}</span>} />
            {inbox.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Requests you’ve received will show here.</p>
            ) : (
              <ul className="mt-1 divide-y divide-[hsl(var(--surface-border))]">
                {earlier.slice(0, 6).map((r) => (
                  <ReferralRow key={r.id} r={r} actor="professional" otherName={r.student} otherId={r.requesterId} href="/app/requests" />
                ))}
              </ul>
            )}
          </Surface>}

          <ProRequestsChart />

          {user?.id && !HIDDEN.trustHistory && <TrustScoreHistory userId={user.id} />}
          {!HIDDEN.incentives && <IncentiveTracker />}
        </div>

        <div className="space-y-6">
          {me && (
            <Surface as="section" aria-labelledby="profile-title">
              <SectionHeading
                title={<span id="profile-title">Your profile</span>}
                action={<Link to="/app/profile?section=work" className="focus-ring rounded text-sm text-primary hover:underline">Edit</Link>}
              />
              <div className="mt-4 flex items-center gap-3">
                <GAvatar name={me.name || '?'} userId={me.id} className="size-12 text-sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{me.name}</p>
                  {(me.designation || me.company) && (
                    <p className="truncate text-[13px] text-muted-foreground">{[me.designation, me.company].filter(Boolean).join(' at ')}</p>
                  )}
                </div>
              </div>
              <dl className="mt-4 space-y-2.5 text-sm">
                {profileFacts.map((f) => (
                  <div key={f.label} className="flex items-baseline justify-between gap-4">
                    <dt className="shrink-0 text-muted-foreground">{f.label}</dt>
                    <dd className="min-w-0 truncate text-right font-medium">{f.value}</dd>
                  </div>
                ))}
              </dl>
              {me.openPositions.length > 0 && (
                <div className="mt-4 border-t border-[hsl(var(--surface-border))] pt-4">
                  <p className="text-xs text-muted-foreground">Roles you refer for</p>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {me.openPositions.slice(0, 6).map((p) => (
                      <li key={p} className="inline-flex h-6 max-w-full items-center truncate rounded-full border border-[hsl(var(--surface-border))] px-2.5 text-xs text-muted-foreground">{p}</li>
                    ))}
                  </ul>
                </div>
              )}
              {(linkedin || github) && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[hsl(var(--surface-border))] pt-4">
                  {linkedin && <a href={linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}><Linkedin className="size-3.5" aria-hidden /> LinkedIn</a>}
                  {github && <a href={github} target="_blank" rel="noopener noreferrer" className={linkClass}><Github className="size-3.5" aria-hidden /> GitHub</a>}
                </div>
              )}
            </Surface>
          )}

          <Surface as="section" aria-label="Capacity">
            <Capacity used={me?.usedThisMonth ?? 0} max={me?.maxPerMonth ?? 5} />
          </Surface>

          {!HIDDEN.talentSearch && (
            <Surface as="section" aria-labelledby="find-title">
              <h2 id="find-title" className="font-display text-base font-semibold tracking-tight">Find people to refer</h2>
              <p className="mt-1 text-sm text-muted-foreground">Browse candidates who are open to work.</p>
              <Button asChild variant="secondary" className="mt-4 w-full">
                <Link to="/app/talent"><Search className="size-4" aria-hidden /> Find candidates</Link>
              </Button>
            </Surface>
          )}

          <Surface as="section" aria-labelledby="messages-title">
            <SectionHeading
              title={<span id="messages-title">Messages</span>}
              action={<Link to={messagesPath} className="focus-ring rounded text-sm text-primary hover:underline">Open</Link>}
            />
            {conversations.length === 0 ? (
              <EmptyState compact icon={MessageSquare} title="No messages" description="Conversations with candidates show up here." />
            ) : (
              <ul className="mt-2 space-y-1">
                {conversations.slice(0, 3).map((c) => (
                  <li key={c.id}>
                    <Link to={`${messagesPath}?conversation=${c.id}`} className="focus-ring -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[hsl(var(--surface-hover))]">
                      <GAvatar name={c.name} userId={c.otherUserId} className="size-8 text-xs" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{c.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{c.lastMessage || 'No messages yet'}</span>
                      </span>
                      {c.unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full border border-primary/40 px-1.5 font-mono text-2xs font-semibold tabular-nums text-primary" aria-label={`${c.unread} unread`}>{c.unread}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Surface>

          <Surface as="section" aria-labelledby="invite-title">
            <h2 id="invite-title" className="font-display text-base font-semibold tracking-tight">Invite colleagues</h2>
            <p className="mt-1 text-sm text-muted-foreground">More professionals at your company means more people get referred.</p>
            {inviteStats && (
              <p className="mt-3 font-mono text-xs tabular-nums text-muted-foreground">{inviteStats.totalInvites} sent · {inviteStats.successfulSignups} joined</p>
            )}
            {inviteCode ? (
              <div className="mt-4 flex gap-2">
                <Button variant="secondary" size="sm" onClick={copyInvite}><Copy className="size-3.5" aria-hidden /> Copy link</Button>
                <Button variant="ghost" size="sm" onClick={shareInvite}><Share2 className="size-3.5" aria-hidden /> Share</Button>
              </div>
            ) : (
              <Button variant="secondary" className="mt-4 w-full" loading={inviting.busy} onClick={generateInvite}>Create invite link</Button>
            )}
          </Surface>

        </div>
      </div>
      <DeclineDialog
        open={declineTarget !== null}
        name={declineTarget?.student}
        onCancel={() => setDeclineTarget(null)}
        onConfirm={(reason) => { const r = declineTarget; setDeclineTarget(null); if (r) void act(r, 'declined', reason) }}
      />
    </div>
  )
}
