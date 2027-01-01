import { ListingNotice } from '@/components/profile/ListingNotice'
import { useBusy } from '@/hooks/useBusy'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Copy, Github, Inbox, Link as LinkIcon, Linkedin, MessageSquare, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ds'
import { Chip, GAvatar } from '@/components/ui-kit'
import { OnboardingChecklist } from '@/components/OnboardingChecklist'
import { TrustScoreHistory } from '@/components/TrustScoreHistory'
import { IncentiveTracker } from '@/components/IncentiveTracker'
import { ProRequestsChart } from '@/components/dashboard/ProRequestsChart'
import { DashColumns, DashHeader, DashPanel, NextStep, PanelEmpty, PanelLink, PanelSkeleton, ROW, ROW_STILL, ReferralRow, RowText, firstName, greeting } from '@/components/dashboard/parts'
import { useApp } from '@/context/AppContext'
import { DeclineDialog } from '@/components/DeclineDialog'
import { receivedCounts } from '@/lib/referralCounts'
import { useAuth } from '@/context/AuthContext'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { type ReferralRequest } from '@/data/constants'
import { useMessagesPath } from '@/hooks/useMessagesPath'
import { HIDDEN } from '@/config/features'
import { generateInviteCode, fetchUserInviteStats, getInviteUrl } from '@/lib/invites'
import { onboardingFor } from '@/lib/onboarding'
import { profileLink } from '@/lib/safeHref'

const PENDING = new Set(['requested', 'under_review'])
const ACCEPTED = new Set(['accepted', 'referral_submitted', 'application_submitted', 'interviewing', 'hired', 'not_selected', 'closed'])

function Capacity({ used, max }: { used: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0
  const left = Math.max(0, max - used)
  return (
    <DashPanel title="This month" action={<span className="text-sm tabular-nums text-muted-foreground">{used} of {max} used</span>}>
      <div className="px-4 pb-5 sm:px-5">
        <div className="h-1 overflow-hidden rounded-full bg-v3-raised" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={used} aria-label="Referral slots used">
          <div className={pct >= 80 ? 'h-full rounded-full bg-v3-warn' : 'h-full rounded-full bg-v3-brand'} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{left === 0 ? 'You’re at your limit. Change it in your profile.' : `${left} referral slot${left === 1 ? '' : 's'} left. You choose how many requests you take.`}</p>
      </div>
    </DashPanel>
  )
}

function PendingRow({ r, onAccept, onDecline, busy }: { r: ReferralRequest; onAccept: () => void; onDecline: () => void; busy: boolean }) {
  return (
    <li className="flex flex-col gap-3 border-t border-v3-line px-4 py-3 sm:flex-row sm:items-center sm:px-5">
      <Link to="/app/requests" viewTransition className="focus-ring flex min-w-0 flex-1 items-center gap-3.5 rounded-md">
        <GAvatar name={r.student || '?'} userId={r.requesterId} className="size-9 text-[13px]" />
        <RowText title={r.student || 'Candidate'} text={`${r.role || 'Open role'}, sent ${r.date}`} />
      </Link>
      <div className="flex shrink-0 gap-2">
        <Button variant="secondary" size="sm" onClick={onDecline} disabled={busy} className="h-11 flex-1 sm:h-9 sm:flex-none">Decline</Button>
        <Button variant="secondary" size="sm" onClick={onAccept} loading={busy} className="h-11 flex-1 sm:h-9 sm:flex-none">Accept</Button>
      </div>
    </li>
  )
}

export default function ProfessionalDashboard({ tabs }: { tabs?: ReactNode }) {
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
  const profileFacts = [
    me?.location ? { label: 'Location', value: me.location } : null,
    me && me.yearsExp > 0 ? { label: 'Experience', value: `${me.yearsExp} year${me.yearsExp === 1 ? '' : 's'}` } : null,
    me?.industry ? { label: 'Department', value: me.industry } : null,
    me ? { label: 'Referrals', value: me.openForReferrals ? 'Open to requests' : 'Paused' } : null,
  ].filter((f): f is { label: string; value: string } => f !== null)
  const messagesPath = useMessagesPath()
  const shownAbove = new Set([...pending.slice(0, 5), ...toSubmit.slice(0, 5)].map((r) => r.id))
  const earlier = inbox.filter((r) => !shownAbove.has(r.id))
  const setupNext = onboarding.loaded ? onboardingFor('professional', onboarding.workData).next : undefined
  const statItems: { label: string; value: string | number; href?: string; hint?: string; linkLabel?: string }[] = [
    { label: 'Waiting', value: pending.length, href: '/app/requests', hint: 'Waiting on you', linkLabel: `${pending.length} waiting on you. Open requests to me` },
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
          label: 'Open requests',
        }
      : setupNext
        ? { title: setupNext.label, body: setupNext.hint, to: setupNext.href, label: 'Open profile' }
        : HIDDEN.talentSearch
          ? { title: 'You’re all caught up', body: 'New requests from candidates show up here.', to: '/app/requests', label: 'Requests to me' }
          : { title: 'Find people to refer', body: 'Browse candidates who are open to work.', to: '/app/talent', label: 'Find candidates' }

  return (
    <div className="space-y-5">
      <DashHeader
        title={name ? `${greeting()}, ${name}` : greeting()}
        line={pending.length > 0
          ? `${pending.length} request${pending.length === 1 ? '' : 's'} waiting for your answer.`
          : 'No requests waiting. Browse candidates you could refer.'}
        stats={statItems}
        tabs={tabs}
      />

      {me && role === 'individual' && <ListingNotice company={me.company} designation={me.designation} ready={ownProfileLoaded && !loading} linkToProfile />}

      <NextStep title={next.title} body={next.body} to={next.to} label={next.label} />

      <DashColumns
        main={
          <>
            <DashPanel title="Waiting for your answer" action={<PanelLink to="/app/requests">{inbox.length > 0 ? 'Open inbox' : 'Requests to me'}</PanelLink>}>
              {loading ? (
                <PanelSkeleton />
              ) : pending.length === 0 ? (
                <PanelEmpty
                  icon={Inbox}
                  title="You’re all caught up"
                  description="New requests from candidates show up here."
                  action={HIDDEN.talentSearch ? undefined : <Button asChild variant="secondary" size="sm"><Link to="/app/talent">Find candidates</Link></Button>}
                />
              ) : (
                <ul>
                  {pending.slice(0, 5).map((r) => (
                    <PendingRow key={r.id} r={r} busy={busyId === r.id} onAccept={() => act(r, 'accepted')} onDecline={() => setDeclineTarget(r)} />
                  ))}
                </ul>
              )}
            </DashPanel>

            {toSubmit.length > 0 && (
              <DashPanel title="Ready to submit">
                <ul>
                  {toSubmit.slice(0, 5).map((r) => (
                    <ReferralRow key={r.id} r={r} actor="professional" otherName={r.student} otherId={r.requesterId} href="/app/requests" />
                  ))}
                </ul>
              </DashPanel>
            )}

            {(inbox.length === 0 || earlier.length > 0) && (
              <DashPanel title={inbox.length === 0 ? 'Recent requests' : 'Earlier requests'}>
                {inbox.length === 0 ? (
                  <p className="border-t border-v3-line px-4 py-5 text-sm text-muted-foreground sm:px-5">Requests you’ve received will show here.</p>
                ) : (
                  <ul>
                    {earlier.slice(0, 6).map((r) => (
                      <ReferralRow key={r.id} r={r} actor="professional" otherName={r.student} otherId={r.requesterId} href="/app/requests" />
                    ))}
                  </ul>
                )}
              </DashPanel>
            )}

            <ProRequestsChart />

            {user?.id && !HIDDEN.trustHistory && <TrustScoreHistory userId={user.id} />}
            {!HIDDEN.incentives && <IncentiveTracker />}
          </>
        }
        side={
          <>
            <Capacity used={me?.usedThisMonth ?? 0} max={me?.maxPerMonth ?? 5} />

            <OnboardingChecklist role="professional" data={onboarding.workData} />

            <DashPanel title="Messages" action={<PanelLink to={messagesPath}>Open</PanelLink>}>
              {conversations.length === 0 ? (
                <PanelEmpty icon={MessageSquare} title="No messages" description="Conversations with candidates show up here." />
              ) : (
                <ul>
                  {conversations.slice(0, 3).map((c) => (
                    <li key={c.id}>
                      <Link to={`${messagesPath}?conversation=${c.id}`} viewTransition className={ROW}>
                        <GAvatar name={c.name} userId={c.otherUserId} className="size-7 text-xs" />
                        <RowText title={c.name} text={c.lastMessage || 'No messages yet'} />
                        {c.unread > 0 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-v3-brand-soft px-1.5 text-[13px] font-medium tabular-nums text-v3-accent" role="img" aria-label={`${c.unread} unread`}>{c.unread}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </DashPanel>

            {me && (
              <DashPanel title="Your profile" action={<PanelLink to="/app/profile?section=work">Edit</PanelLink>}>
                <div className={ROW_STILL}>
                  <GAvatar name={me.name || '?'} userId={me.id} className="size-9 text-[13px]" />
                  <RowText title={me.name} text={[me.designation, me.company].filter(Boolean).join(' at ')} />
                </div>
                {profileFacts.length > 0 && (
                  <dl className="space-y-2 border-t border-v3-line px-4 py-4 text-sm sm:px-5">
                    {profileFacts.map((f) => (
                      <div key={f.label} className="flex items-baseline justify-between gap-4">
                        <dt className="shrink-0 text-muted-foreground">{f.label}</dt>
                        <dd className="min-w-0 truncate text-right font-medium">{f.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {me.openPositions.length > 0 && (
                  <div className="border-t border-v3-line px-4 py-4 sm:px-5">
                    <p className="text-[13px] text-muted-foreground">Roles you refer for</p>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {me.openPositions.slice(0, 6).map((p) => <li key={p} className="max-w-full"><Chip>{p}</Chip></li>)}
                    </ul>
                  </div>
                )}
                {(linkedin || github) && (
                  <div className="flex flex-wrap gap-2 border-t border-v3-line px-4 py-4 sm:px-5">
                    {linkedin && <Button asChild variant="secondary" size="sm"><a href={linkedin} target="_blank" rel="noopener noreferrer"><Linkedin aria-hidden /> LinkedIn</a></Button>}
                    {github && <Button asChild variant="secondary" size="sm"><a href={github} target="_blank" rel="noopener noreferrer"><Github aria-hidden /> GitHub</a></Button>}
                  </div>
                )}
              </DashPanel>
            )}

            <DashPanel title="Invite colleagues">
              <div className="px-4 pb-5 sm:px-5">
                <p className="text-sm text-muted-foreground">More professionals at your company means more people get referred.</p>
                {inviteStats && (
                  <p className="mt-2 text-sm tabular-nums text-muted-foreground">{inviteStats.totalInvites} sent, {inviteStats.successfulSignups} joined</p>
                )}
                <div className="mt-3.5 flex gap-2">
                  {inviteCode ? (
                    <>
                      <Button variant="secondary" size="sm" onClick={copyInvite}><Copy aria-hidden /> Copy link</Button>
                      <Button variant="ghost" size="sm" onClick={shareInvite}><Share2 aria-hidden /> Share</Button>
                    </>
                  ) : (
                    <Button variant="secondary" size="sm" loading={inviting.busy} onClick={generateInvite}>{!inviting.busy && <LinkIcon aria-hidden />} Create invite link</Button>
                  )}
                </div>
              </div>
            </DashPanel>
          </>
        }
      />
      <DeclineDialog
        open={declineTarget !== null}
        name={declineTarget?.student}
        onCancel={() => setDeclineTarget(null)}
        onConfirm={(reason) => { const r = declineTarget; setDeclineTarget(null); if (r) void act(r, 'declined', reason) }}
      />
    </div>
  )
}
