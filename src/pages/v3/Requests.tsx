import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { useBusy } from '@/hooks/useBusy'
import { type ReferralRequest, DECLINE_REASONS, declineFeedback, profileUrl } from '@/data/constants'
import { useMessagesPath } from '@/hooks/useMessagesPath'
import { lifecycleSupported } from '@/lib/db'
import type { ReferralAction } from '@/lib/referralFlow'
import { REQUEST_STEPS, canMove, requestRow, shortDate, type RequestRow, type RequestSide } from '@/lib/requestRows'
import { hiddenReason } from '@/lib/listing'
import { type AppliedMap, fetchApplied, markApplied } from '@/lib/applied'
import { candidateStrip, isFresher, studyLine } from '@/lib/fresher'
import { useBlocks } from '@/hooks/useBlocks'
import { SafetyMenu } from '@/components/SafetyMenu'
import { onReferralAccepted, onReferralRejected } from '@/lib/v2/behaviorScore'
import ResumePreview from '@/components/ResumePreview'
import { ShareReferrer } from '@/components/ShareReferrer'
import { CompanyName, SkelRows, V3Page, firstName } from '@/components/v3/parts'
import { PreviewBar, usePreviewState } from '@/components/v3/preview'
import { cn } from '@/lib/utils'

const STATES = ['loading', 'empty', 'error', 'limit'] as const
type Mode = 'withdraw' | 'result' | 'decline' | 'details' | 'notyet'

function Stepper({ step }: { step: number }) {
  if (!step) return null
  return (
    <ol className="mt-4 grid grid-cols-5 gap-1" aria-label={`Step ${step} of 5, ${REQUEST_STEPS[step - 1]}`}>
      {REQUEST_STEPS.map((s, i) => (
        <li key={s} aria-current={i + 1 === step ? 'step' : undefined}>
          <span className={cn('block h-0.5 rounded-full', i + 1 <= step ? 'bg-v3-accent' : 'bg-v3-edge')} />
          <span className={cn('mt-2 hidden text-xs sm:block', i + 1 === step ? 'text-v3-ink' : 'text-v3-mute')}>{s}</span>
        </li>
      ))}
    </ol>
  )
}

function Details({ r, mine = false }: { r: ReferralRequest; mine?: boolean }) {
  const c = mine ? undefined : r.candidate
  const fresher = isFresher(c)
  const about = fresher && c
    ? [studyLine(c), c.targetRole && `Wants: ${c.targetRole}`].filter(Boolean).join(' · ')
    : [c?.headline, c?.location].filter(Boolean).join(' · ')
  const strip = mine ? [] : candidateStrip(c, !!r.studentResumeUrl)
  const skills = c?.skills?.slice(0, fresher ? 3 : 8) ?? []
  return (
    <dl className="mt-4 grid gap-4 border-t border-v3-line pt-4">
      {r.note && (
        <div>
          <dt className="t-meta">{mine ? 'Your note' : 'Their note'}</dt>
          <dd className="t-body mt-1 whitespace-pre-line break-words">{r.note}</dd>
        </div>
      )}
      {(r.jobUrl || r.jobRef) && (
        <div>
          <dt className="t-meta">The job</dt>
          <dd className="t-body mt-1 break-all">
            {r.jobUrl && <a href={r.jobUrl} target="_blank" rel="noopener noreferrer nofollow" className="link">{r.jobUrl}</a>}
            {r.jobUrl && r.jobRef && <span className="text-v3-mute"> · </span>}
            {r.jobRef && <span>Job ID {r.jobRef}</span>}
          </dd>
        </div>
      )}
      {r.jobDescription && (
        <div>
          <dt className="t-meta">Job description</dt>
          <dd className="t-sub mt-1 max-h-48 overflow-y-auto whitespace-pre-line break-words">{r.jobDescription}</dd>
        </div>
      )}
      {(about || skills.length > 0) && (
        <div data-candidate={fresher ? 'fresher' : 'experienced'}>
          <dt className="t-meta">About them</dt>
          <dd className="t-body mt-1">{about}{about && skills.length ? <span className="text-v3-mute"> · </span> : null}{skills.join(', ')}</dd>
        </div>
      )}
      {fresher && (c?.projects?.length ?? 0) > 0 && (
        <div>
          <dt className="t-meta">Top projects</dt>
          <dd className="t-body mt-1">{c!.projects!.join(' · ')}</dd>
        </div>
      )}
      {strip.length > 0 && <p className="t-meta border-t border-v3-line pt-3" data-trust-strip>{strip.join(' · ')}</p>}
    </dl>
  )
}

export default function Requests({ side }: { side: RequestSide }) {
  const { requests, professionals, loading, startConversation, referralAction, setRequestStatus, submitReferral, canSendReferral } = useApp()
  const messagesPath = useMessagesPath()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { enabled, forced } = usePreviewState(STATES)
  const [tab, setTab] = useState<'active' | 'done'>('active')
  const [open, setOpen] = useState<{ id: string; mode: Mode } | null>(null)
  const [reason, setReason] = useState('')
  const [resume, setResume] = useState<{ url: string; name: string } | null>(null)
  const [lifecycle, setLifecycle] = useState(false)
  const [applied, setApplied] = useState<AppliedMap | null>(null)
  const blocks = useBlocks(user?.id)
  const actions = useBusy()
  const asked = side === 'asked'

  useEffect(() => {
    let live = true
    lifecycleSupported().then((ok) => { if (live) setLifecycle(ok) }).catch(() => undefined)
    return () => { live = false }
  }, [])

  useEffect(() => {
    let live = true
    if (!user?.id) return
    fetchApplied().then((m) => { if (live) setApplied(m) }).catch(() => undefined)
    return () => { live = false }
  }, [user?.id])

  const me = professionals.find((p) => p.id === user?.id)
  const rows = useMemo(() => {
    const mine = requests.filter((r) => (asked ? r.requesterId === user?.id : r.professionalId === user?.id))
    return mine.map((r) => {
      const pro = asked ? professionals.find((p) => p.id === r.professionalId) : undefined
      const otherName = asked ? pro?.name || r.professionalName || '' : r.student
      const company = asked ? pro?.company ?? '' : me?.company ?? ''
      const unreachable = asked && !!pro && hiddenReason(pro) !== null
      const otherId = asked ? r.professionalId : r.requesterId
      const blocked = !!otherId && blocks.hidden.has(otherId)
      const appliedAt = applied ? applied.get(r.id) ?? null : undefined
      const row: RequestRow = requestRow(r, side, { other: firstName(otherName, ''), company, reason: declineFeedback(r.declineReason), unreachable, appliedAt, blocked })
      const movable = asked && !blocked && canMove(r, unreachable)
      const otherPath = asked ? (pro ? profileUrl('professional', pro.id, pro.slug) : null) : r.requesterId ? profileUrl('job_seeker', r.requesterId) : null
      const logoUrl = (asked ? pro : me)?.companyLogoUrl
      return { r, row, otherName, otherPath: blocked ? null : otherPath, otherId, blocked, appliedAt, company, logoUrl, movable, first: firstName(otherName, 'them') }
    })
  }, [requests, professionals, asked, side, user?.id, me, applied, blocks])

  const activeCount = rows.filter((x) => x.row.tab === 'active').length
  const doneCount = rows.length - activeCount
  const shown = rows.filter((x) => x.row.tab === tab)
  const needsMe = rows.filter((x) => (asked ? x.r.status === 'referral_submitted' : x.r.status === 'requested' || x.r.status === 'under_review' || x.r.status === 'accepted')).length
  const lead = asked
    ? needsMe === 0 ? 'Nothing needs your answer right now.' : needsMe === 1 ? 'One request needs your answer.' : `${needsMe} requests need your answer.`
    : needsMe === 0 ? 'Nobody is waiting on you.' : needsMe === 1 ? 'One person is waiting on you.' : `${needsMe} people are waiting on you.`
  const view = forced === 'loading' || (loading && rows.length === 0) ? 'loading' : forced === 'error' ? 'error' : forced === 'empty' || rows.length === 0 ? 'empty' : 'list'
  const limited = forced === 'limit' || (asked ? !canSendReferral : !!me && !me.openForReferrals)
  const hidden = !asked && me?.openForReferrals ? hiddenReason(me) : null

  const act = (r: ReferralRequest, action: ReferralAction, success: string, why?: string) => actions.run(async () => {
    const ok = action === 'accept' ? await setRequestStatus(r.id, 'accepted')
      : action === 'decline' ? await setRequestStatus(r.id, 'declined', why)
        : action === 'submit' ? await submitReferral(r.id)
          : await referralAction(r.id, action)
    if (!ok) return
    toast.success(success)
    if (action === 'accept') onReferralAccepted(r.id).catch(() => undefined)
    if (action === 'decline') onReferralRejected(r.id).catch(() => undefined)
    setOpen(null)
    setReason('')
  }, `${r.id}:${action}`)
  const message = (r: ReferralRequest) => actions.run(async () => {
    const other = asked ? r.professionalId : r.requesterId
    if (!other) return
    const conv = await startConversation(other)
    if (conv) navigate(`${messagesPath}?conversation=${conv}`)
  }, `${r.id}:message`)
  const apply = (r: ReferralRequest) => actions.run(async () => {
    if (!user?.id) return
    const at = await markApplied(r.id, user.id)
    if (!at) { toast.error('That did not save. Check your connection and try again.'); return }
    setApplied((prev) => new Map(prev ?? []).set(r.id, at))
    toast.success('Marked as applied')
  }, `${r.id}:applied`)
  const busy = (r: ReferralRequest, key: string) => actions.busyKey === `${r.id}:${key}`
  const toggle = (id: string, mode: Mode) => setOpen((o) => (o?.id === id && o.mode === mode ? null : { id, mode }))

  const buttons = (x: (typeof rows)[number]) => {
    const { r, first, company } = x
    if (x.blocked) return null
    const mode = open?.id === r.id ? open.mode : null
    const msg = (cls = 'btn-secondary') => <button type="button" className={`${cls} flex-1 sm:flex-none`} disabled={actions.busy || !(asked ? r.professionalId : r.requesterId)} onClick={() => message(r)}>{busy(r, 'message') ? 'Opening…' : `Message ${first}`}</button>
    const again = <Link to={company ? `/app/professionals?q=${encodeURIComponent(company)}` : '/app/professionals'} className="btn-secondary flex-1 sm:flex-none">Ask someone else</Link>

    if (mode === 'withdraw') return (
      <>
        <button type="button" className="btn-secondary flex-1 sm:flex-none" disabled={actions.busy} onClick={() => act(r, 'cancel', 'Request withdrawn')}>{busy(r, 'cancel') ? 'Withdrawing…' : 'Yes, withdraw'}</button>
        <button type="button" className="btn-ghost btn-edge" onClick={() => setOpen(null)}>Keep</button>
      </>
    )
    if (mode === 'result') return (
      <>
        <button type="button" className="btn-primary flex-1 sm:flex-none" disabled={actions.busy} onClick={() => act(r, 'hired', 'Result saved. Congratulations.')}>{busy(r, 'hired') ? 'Saving…' : 'I got an offer'}</button>
        <button type="button" className="btn-secondary flex-1 sm:flex-none" disabled={actions.busy} onClick={() => act(r, 'not_selected', 'Result saved')}>{busy(r, 'not_selected') ? 'Saving…' : 'Not selected'}</button>
        <button type="button" className="btn-ghost flex-1 sm:flex-none" disabled={actions.busy} onClick={() => act(r, 'close', 'Saved')}>{busy(r, 'close') ? 'Saving…' : 'No update'}</button>
        <button type="button" className="btn-ghost btn-edge" onClick={() => setOpen(null)}>Cancel</button>
      </>
    )
    if (mode === 'decline') return (
      <>
        <button type="button" className="btn-secondary flex-1 sm:flex-none" disabled={actions.busy} onClick={() => act(r, 'decline', 'Request declined', reason || undefined)}>{busy(r, 'decline') ? 'Declining…' : 'Decline'}</button>
        <button type="button" className="btn-ghost btn-edge" onClick={() => { setOpen({ id: r.id, mode: 'details' }); setReason('') }}>Keep</button>
      </>
    )

    if (asked) {
      switch (r.status) {
        case 'requested':
        case 'under_review': return <>{x.movable ? <Link to={`/app/professionals?move=${r.id}`} className="btn-primary flex-1 sm:flex-none" data-move-request>Move request</Link> : msg()}<button type="button" className="btn-ghost btn-edge" onClick={() => toggle(r.id, 'withdraw')}>Withdraw</button></>
        case 'referral_submitted': return (
          <>
            <button type="button" className="btn-primary flex-1 sm:flex-none" disabled={actions.busy} onClick={() => act(r, 'mark_applied', 'Confirmed. Thank you.')}>{busy(r, 'mark_applied') ? 'Saving…' : 'Yes, I was referred'}</button>
            {mode === 'notyet' ? msg('btn-ghost') : <button type="button" className="btn-ghost btn-edge" onClick={() => toggle(r.id, 'notyet')}>Not yet</button>}
          </>
        )
        case 'application_submitted': return x.appliedAt === null
          ? <><button type="button" className="btn-primary flex-1 sm:flex-none" data-mark-applied disabled={actions.busy} onClick={() => apply(r)}>{busy(r, 'applied') ? 'Saving…' : 'I applied on the company site'}</button><button type="button" className="btn-ghost btn-edge" onClick={() => toggle(r.id, 'result')}>Add the result</button></>
          : lifecycle
          ? <><button type="button" className="btn-secondary flex-1 sm:flex-none" disabled={actions.busy} onClick={() => act(r, 'interview', 'Saved. Good luck.')}>{busy(r, 'interview') ? 'Saving…' : 'Interviews started'}</button><button type="button" className="btn-ghost btn-edge" onClick={() => toggle(r.id, 'result')}>Add the result</button></>
          : msg()
        case 'interviewing': return <button type="button" className="btn-secondary flex-1 sm:flex-none" onClick={() => toggle(r.id, 'result')}>Add the result</button>
        case 'accepted': return msg()
        case 'hired': return <button type="button" className="btn-secondary flex-1 sm:flex-none" disabled={actions.busy} onClick={() => message(r)}>Thank {first}</button>
        default: return again
      }
    }
    switch (r.status) {
      case 'requested':
      case 'under_review': return mode === 'details'
        ? (
          <>
            <button type="button" className="btn-primary flex-1 sm:flex-none" disabled={actions.busy} onClick={() => act(r, 'accept', `Accepted. ${first} will be told.`)}>{busy(r, 'accept') ? 'Accepting…' : 'Accept'}</button>
            <button type="button" className="btn-ghost btn-edge" onClick={() => setOpen({ id: r.id, mode: 'decline' })}>Decline</button>
          </>
        )
        : <button type="button" className="btn-primary flex-1 sm:flex-none" aria-expanded={false} onClick={() => toggle(r.id, 'details')}>Review request</button>
      case 'accepted': return (
        <>
          <button type="button" className="btn-primary flex-1 sm:flex-none" disabled={actions.busy} onClick={() => act(r, 'submit', `Marked as submitted. ${first} will be asked to confirm.`)}>{busy(r, 'submit') ? 'Saving…' : 'Mark as submitted'}</button>
          <button type="button" className="btn-ghost btn-edge" aria-expanded={mode === 'details'} onClick={() => toggle(r.id, 'details')}>{mode === 'details' ? 'Hide' : 'Details'}</button>
        </>
      )
      case 'hired': return <Link to="/app/top-referrers" className="btn-secondary flex-1 sm:flex-none">See your scorecard</Link>
      case 'expired': return <Link to="/app/profile" className="btn-secondary flex-1 sm:flex-none">Set availability</Link>
      default: return msg()
    }
  }

  return (
    <V3Page>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="t-title [.mobile-shell_&]:sr-only">Requests</h1>
          <p className="t-sub mt-1">{view === 'list' ? lead : asked ? 'Requests you sent.' : 'Requests people sent you.'}</p>
        </div>
        <nav className="seg" aria-label="Whose requests">
          <Link to="/app/referrals" aria-current={asked ? 'page' : undefined}>I asked</Link>
          <Link to="/app/requests" aria-current={asked ? undefined : 'page'}>Asked of me</Link>
        </nav>
      </div>

      <div className="tabs mt-6" role="tablist" aria-label="Status">
        <button type="button" role="tab" className="tab" aria-selected={tab === 'active'} onClick={() => setTab('active')}>Active <span className="num text-v3-mute">{view === 'list' ? activeCount : ''}</span></button>
        <button type="button" role="tab" className="tab" aria-selected={tab === 'done'} onClick={() => setTab('done')}>Finished <span className="num text-v3-mute">{view === 'list' ? doneCount : ''}</span></button>
      </div>

      {view === 'list' && limited && (
        <div className="notice border-t-0" role="status">
          <p className="notice-text">{asked ? 'You have sent 5 requests today, which is the daily limit. You can ask again tomorrow.' : 'You are not taking new requests right now. The requests below still work.'}</p>
          <Link to={asked ? '/app/professionals' : '/app/profile'} className="btn-secondary shrink-0">{asked ? 'See who is active' : 'Take requests again'}</Link>
        </div>
      )}

      {view !== 'loading' && view !== 'error' && hidden && !limited && (
        <div className="notice border-t-0" role="status" data-hidden-notice={hidden}>
          <p className="notice-text">{hidden === 'incomplete' ? 'People cannot find you yet. Your profile shows in Get a referral once it has your company and job title.' : 'You are hidden from Get a referral because requests have waited more than a week. Answer the requests below and you are listed again.'}</p>
          {hidden === 'incomplete' && <Link to="/app/profile" className="btn-secondary shrink-0">Add my company</Link>}
        </div>
      )}

      {view === 'loading' && <SkelRows count={4} label="Loading requests" />}

      {view === 'list' && shown.length > 0 && (
        <ul className="list border-t-0">
          {shown.map((x) => {
            const { r, row, otherName, otherPath, company, logoUrl } = x
            const mode = open?.id === r.id ? open.mode : null
            const line = mode === 'withdraw' ? `Withdraw this request? This does not count against ${x.first}.`
              : mode === 'result' ? 'What was the result?'
                : mode === 'decline' ? `Decline ${x.first}? A reason is optional and helps them.`
                  : mode === 'notyet' ? `No problem. Come back when ${company || 'the company'} contacts you. You can message ${x.first} to check.`
                    : row.line
            return (
              <li key={r.id} className="item">
                <div className="flex items-baseline justify-between gap-4">
                  <p className="min-w-0 truncate"><span className="t-strong">{r.role}</span>{company && <span className="t-sub"> · <CompanyName name={company} logoUrl={logoUrl} /></span>}</p>
                  <p className={cn('flex shrink-0 items-center gap-1 text-xs', row.step ? 'text-v3-ink' : 'text-v3-mute')}>{row.state}{x.otherId && !x.blocked && <SafetyMenu targetId={x.otherId} targetName={otherName} className="-my-3 -mr-3 text-v3-mute hover:text-v3-ink" />}</p>
                </div>
                <p className="t-meta mt-1">{asked ? 'Asked' : 'From'} {otherName && otherPath ? <Link to={otherPath} className="text-v3-ink hover:underline">{otherName}</Link> : otherName || (asked ? 'a referrer' : 'someone')} · sent {shortDate(r.createdAt, r.date)}{r.jobRef ? ` · Job ID ${r.jobRef}` : ''}{row.step ? <span className="sm:hidden"> · step {row.step} of 5</span> : null}</p>
                <Stepper step={row.step} />
                {asked && (r.note || r.jobUrl || r.jobRef || r.jobDescription) && (
                  <p className="mt-2"><button type="button" className="link link-tap" aria-expanded={mode === 'details'} onClick={() => toggle(r.id, 'details')}>{mode === 'details' ? 'Hide what you sent' : 'See what you sent'}</button></p>
                )}
                {asked && mode === 'details' && <Details r={r} mine />}
                {!asked && (mode === 'details' || mode === 'decline') && <Details r={r} />}
                {!asked && (mode === 'details' || mode === 'decline') && r.studentResumeUrl && (
                  <p className="mt-2"><button type="button" className="link link-tap" onClick={() => setResume({ url: r.studentResumeUrl!, name: `${r.student || 'candidate'}_resume.pdf` })}>See the resume</button></p>
                )}
                {mode === 'decline' && (
                  <div className="seg mt-4" role="group" aria-label="Reason">
                    {DECLINE_REASONS.map((d) => (
                      <button key={d.value} type="button" aria-pressed={reason === d.value} onClick={() => setReason(reason === d.value ? '' : d.value)}>{d.label}</button>
                    ))}
                  </div>
                )}
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                  <p className={cn('flex-1 text-sm', row.warn && !mode ? 'text-v3-warn' : 'text-v3-ink')}>{line}</p>
                  <div className="flex items-center gap-1 sm:shrink-0">{buttons(x)}</div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {view === 'list' && shown.length === 0 && (
        <div className="empty border-t-0">
          <p className="t-head">{tab === 'active' ? 'Nothing active' : 'Nothing finished yet'}</p>
          <p className="t-sub mx-auto mt-1 max-w-sm">{tab === 'active' ? 'Finished requests are in the other tab.' : 'Requests move here when they end.'}</p>
        </div>
      )}

      {view === 'empty' && (
        <div className="empty border-t-0">
          <p className="t-head">{asked ? 'You have not asked anyone yet' : 'Nobody has asked you yet'}</p>
          <p className="t-sub mx-auto mt-1 max-w-sm">{asked ? 'Pick a person at a company you want to join. A request takes about two minutes. A chat message on its own is not a request, so it does not show here.' : 'Requests appear here when someone asks you. Check that your company and job title are filled in.'}</p>
          <Link to={asked ? '/app/professionals' : '/app/profile'} className="btn-primary mt-6">{asked ? 'Find a person' : 'Check my profile'}</Link>
        </div>
      )}

      {view === 'error' && (
        <div className="empty border-t-0" role="alert">
          <p className="t-head">Your requests did not load</p>
          <p className="t-sub mt-1">Check your connection. Your requests are safe.</p>
          <button type="button" className="btn-secondary mt-6" onClick={() => window.location.reload()}>Try again</button>
        </div>
      )}

      {!asked && me?.openForReferrals && !hidden && view !== 'loading' && view !== 'error' && (
        <div className="mt-8 border-t border-v3-line pt-6"><ShareReferrer id={me.id} slug={me.slug} company={me.company} /></div>
      )}

      {resume && <ResumePreview url={resume.url} fileName={resume.name} open onOpenChange={(o) => { if (!o) setResume(null) }} />}
      <PreviewBar enabled={enabled} forced={forced} states={STATES} />
    </V3Page>
  )
}
