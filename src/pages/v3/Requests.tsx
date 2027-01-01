import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { useBusy } from '@/hooks/useBusy'
import { type ReferralRequest, DECLINE_REASONS, declineFeedback, profileUrl } from '@/data/constants'
import { lifecycleSupported } from '@/lib/db'
import type { ReferralAction } from '@/lib/referralFlow'
import { canMove, requestRow, shortDate, type RequestRow, type RequestSide } from '@/lib/requestRows'
import { hiddenReason } from '@/lib/listing'
import { type AppliedMap, fetchApplied, markApplied } from '@/lib/applied'
import { RequestDetails as Details } from './RequestDetails'
import { useBlocks } from '@/hooks/useBlocks'
import { STAGES, activityText, stageOf, type PipelineFilter } from '@/lib/pipeline'
import { PipelineDrawer, type DrawerTab } from './PipelineDrawer'
import { SafetyMenu } from '@/components/SafetyMenu'
import { onReferralAccepted, onReferralRejected } from '@/lib/v2/behaviorScore'
import ResumePreview from '@/components/ResumePreview'
import { ShareReferrer } from '@/components/ShareReferrer'
import { Avatar, CompanyName, SkelRows, V3Page, firstName } from '@/components/v3/parts'
import { PreviewBar, usePreviewState } from '@/components/v3/preview'
import { StatusBadge } from '@/components/ds'
import { useCompactShell } from '@/hooks/use-mobile'
import { REFERRAL_STAGES, referralProgress } from '@/lib/referralStage'
import { cn } from '@/lib/utils'

const STATES = ['loading', 'empty', 'error', 'limit'] as const
type Mode = 'withdraw' | 'result' | 'decline' | 'notyet'

const PILL = { requested: 'requested', connected: 'accepted', referred: 'referral_submitted', applied: 'application_submitted', closed: 'closed' } as const

function Track({ done, ended, label }: { done: number; ended: boolean; label: string }) {
  return (
    <ol className="grid grid-cols-5 gap-1.5" aria-label={label}>
      {REFERRAL_STAGES.map((stage, i) => (
        <li key={stage} aria-current={i === done - 1 ? 'step' : undefined} className={cn('border-t-[3px] pt-2.5 text-xs leading-4 sm:text-[13px]', i < done ? (ended ? 'border-v3-field text-v3-mute' : 'border-v3-brand text-v3-ink-2') : 'border-v3-line text-v3-mute', i === done - 1 && 'font-semibold text-v3-ink')}>{stage}</li>
      ))}
    </ol>
  )
}

export default function Requests({ side }: { side: RequestSide }) {
  const { requests, professionals, visibleProfessionals, bookmarks, toggleBookmark, conversations, loading, referralAction, setRequestStatus, submitReferral, canSendReferral } = useApp()
  const { user } = useAuth()
  const { enabled, forced } = usePreviewState(STATES)
  const [tab, setTab] = useState<PipelineFilter>('active')
  const [drawer, setDrawer] = useState<{ id: string; tab: DrawerTab } | null>(null)
  const [open, setOpen] = useState<{ id: string; mode: Mode } | null>(null)
  const [params, setParams] = useSearchParams()
  const compact = useCompactShell()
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
      const unread = otherId && !blocked ? conversations.find((c) => c.otherUserId === otherId)?.unread ?? 0 : 0
      return { r, row, stage: stageOf(r.status, appliedAt, blocked), unread, otherName, otherPath: blocked ? null : otherPath, otherId, blocked, appliedAt, company, logoUrl, movable, first: firstName(otherName, 'them') }
    })
  }, [requests, professionals, asked, side, user?.id, me, applied, blocks, conversations])

  const activeCount = rows.filter((x) => x.row.tab === 'active').length
  const shown = tab === 'shortlisted' ? [] : rows.filter((x) => (tab === 'active' ? x.row.tab === 'active' : x.stage === tab))
  const shortlist = useMemo(() => {
    if (!asked) return []
    const busyWith = new Set(rows.filter((x) => x.row.tab === 'active').map((x) => x.r.professionalId))
    return visibleProfessionals.filter((p) => bookmarks.includes(p.id) && !busyWith.has(p.id) && p.id !== user?.id)
  }, [asked, rows, visibleProfessionals, bookmarks, user?.id])
  const filters: { key: PipelineFilter; label: string; n: number }[] = [
    { key: 'active', label: 'Active', n: activeCount },
    ...(asked ? [{ key: 'shortlisted' as const, label: 'Shortlisted', n: shortlist.length }] : []),
    ...STAGES.map((s) => ({ key: s.key as PipelineFilter, label: !asked && s.key === 'requested' ? 'New' : s.label, n: rows.filter((x) => x.stage === s.key).length })),
  ]
  const drawerRow = drawer ? rows.find((x) => x.r.id === drawer.id) : undefined
  const needsMe = rows.filter((x) => (asked ? x.r.status === 'referral_submitted' : x.r.status === 'requested' || x.r.status === 'under_review' || x.r.status === 'accepted')).length
  const toAnswer = asked ? 0 : rows.filter((x) => x.r.status === 'requested' || x.r.status === 'under_review').length
  const toSubmit = asked ? 0 : rows.filter((x) => x.r.status === 'accepted').length
  const lead = asked
    ? needsMe === 0 ? 'Nothing needs your answer right now.' : needsMe === 1 ? 'One request needs your answer.' : `${needsMe} requests need your answer.`
    : [toAnswer === 1 ? 'One request needs your answer' : toAnswer > 1 ? `${toAnswer} requests need your answer` : '', toSubmit === 1 ? (toAnswer ? 'one accepted referral to submit' : 'One accepted referral to submit') : toSubmit > 1 ? `${toSubmit} accepted referrals to submit` : ''].filter(Boolean).join(', and ').concat('.').replace(/^\.$/, 'Nobody is waiting on you.')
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
  const message = (r: ReferralRequest) => setDrawer({ id: r.id, tab: 'thread' })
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
    const msg = (cls = 'btn-secondary') => <button type="button" className={`${cls} flex-1 sm:flex-none`} disabled={actions.busy || !(asked ? r.professionalId : r.requesterId)} onClick={() => message(r)}>{`Message ${first}`}</button>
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
        <button type="button" className="btn-ghost btn-edge" onClick={() => { setOpen(null); setReason('') }}>Keep</button>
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
      case 'under_review': return (
        <>
          <button type="button" className="btn-primary flex-1 sm:flex-none" disabled={actions.busy} onClick={() => act(r, 'accept', `Accepted. ${first} will be told.`)}>{busy(r, 'accept') ? 'Accepting…' : 'Accept'}</button>
          <button type="button" className="btn-secondary flex-1 sm:flex-none" onClick={() => toggle(r.id, 'decline')}>Decline</button>
        </>
      )
      case 'accepted': return (
        <>
          <button type="button" className="btn-primary flex-1 sm:flex-none" disabled={actions.busy} onClick={() => act(r, 'submit', `Marked as submitted. ${first} will be asked to confirm.`)}>{busy(r, 'submit') ? 'Saving…' : 'Mark as submitted'}</button>
          {msg()}
        </>
      )
      case 'hired': return <Link to="/app/top-referrers" className="btn-secondary flex-1 sm:flex-none">See your scorecard</Link>
      case 'expired': return <Link to="/app/profile" className="btn-secondary flex-1 sm:flex-none">Set availability</Link>
      default: return msg()
    }
  }

  const askedFor = params.get('request')
  const picked = shown.find((x) => x.r.id === askedFor) ?? (compact ? undefined : shown[0])
  const choose = (id: string | null) => {
    const next = new URLSearchParams(params)
    if (id) next.set('request', id)
    else next.delete('request')
    setParams(next, { replace: !compact, preventScrollReset: !compact })
    setOpen(null)
    setReason('')
  }
  const chooseTab = (next: PipelineFilter) => { setTab(next); if (askedFor) choose(null) }

  const detail = (x: (typeof rows)[number]) => {
    const { r, row, otherName, otherPath, company, logoUrl } = x
    const mode = open?.id === r.id ? open.mode : null
    const line = mode === 'withdraw' ? `Withdraw this request? This does not count against ${x.first}.`
      : mode === 'result' ? 'What was the result?'
        : mode === 'decline' ? `Decline ${x.first}? A reason is optional and helps them.`
          : mode === 'notyet' ? `No problem. Come back when ${company || 'the company'} contacts you. You can message ${x.first} to check.`
            : row.line
    const progress = referralProgress(r.status)
    const done = r.status === 'application_submitted' && !x.appliedAt ? 4 : progress.done
    const hasDetails = Boolean(r.note || r.jobUrl || r.jobRef || r.jobDescription)
    const activity = activityText(r.updatedAt, r.createdAt)
    return (
      <article aria-labelledby="request-title" data-stage={x.stage} data-request-detail>
        <header className="flex items-start gap-3.5">
          <Avatar name={otherName || '?'} className="size-11 text-sm" />
          <div className="min-w-0 flex-1">
            <h2 id="request-title" className="break-words text-xl font-semibold leading-7 tracking-[-0.018em]">{r.role || 'Open role'}</h2>
            <p className="t-sub">{asked ? 'Asked ' : 'From '}{otherName && otherPath ? <Link to={otherPath} viewTransition className="font-medium text-v3-ink hover:underline">{otherName}</Link> : otherName || (asked ? 'a referrer' : 'someone')}{asked && company && <> at <CompanyName name={company} logoUrl={logoUrl} /></>}</p>
          </div>
          {x.otherId && !x.blocked && <SafetyMenu targetId={x.otherId} targetName={otherName} className="-mr-2 text-v3-mute hover:text-v3-ink" />}
        </header>

        <div className="mt-6"><Track done={x.blocked ? 1 : done} ended={x.stage === 'closed'} label={`Stage ${done} of 5: ${row.state}`} /></div>

        <section className="mt-6 rounded-xl bg-v3-grey p-4 sm:p-5" aria-label="Next step">
          <p className={cn('text-[15px] font-medium leading-6', row.warn && !mode ? 'text-v3-warn' : 'text-v3-ink')} aria-live="polite">{line}</p>
          {mode === 'decline' && (
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Reason">
              {DECLINE_REASONS.map((d) => (
                <button key={d.value} type="button" className="pick" aria-pressed={reason === d.value} onClick={() => setReason(reason === d.value ? '' : d.value)}>{d.label}</button>
              ))}
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2 empty:hidden">{buttons(x)}</div>
        </section>

        <dl className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-3">
          <div><dt className="t-meta">Sent</dt><dd className="t-body">{shortDate(r.createdAt, r.date)}</dd></div>
          {activity && <div><dt className="t-meta">Last activity</dt><dd className="t-body">{activity.replace(/^active /, '').replace(/^./, (c) => c.toUpperCase())}</dd></div>}
          {x.otherId && !x.blocked && <div><dt className="t-meta">Messages</dt><dd className="t-body"><button type="button" className="link link-tap" data-unread={x.unread > 0 || undefined} onClick={() => message(r)}>{x.unread > 0 ? `${x.unread} new` : 'Open chat'}</button></dd></div>}
        </dl>

        {(hasDetails || (!asked && r.studentResumeUrl)) && (
          <section className="mt-6 border-t border-v3-line pt-6" aria-label={asked ? 'What you sent' : 'What they sent'}>
            <h3 className="t-head">{asked ? 'What you sent' : 'What they sent'}</h3>
            {hasDetails && <Details r={r} mine={asked} />}
            {!asked && r.studentResumeUrl && <button type="button" className="btn-secondary mt-4" onClick={() => setResume({ url: r.studentResumeUrl!, name: `${r.student || 'candidate'}_resume.pdf` })}>See the resume</button>}
          </section>
        )}
      </article>
    )
  }

  const showDetailOnly = compact && view === 'list' && tab !== 'shortlisted' && picked

  if (showDetailOnly) {
    return (
      <V3Page>
        <button type="button" className="btn-ghost -ml-3 mb-3" onClick={() => choose(null)}><ArrowLeft className="size-[18px]" strokeWidth={1.75} aria-hidden />{asked ? 'My requests' : 'Requests to me'}</button>
        {detail(picked)}
        {overlays()}
      </V3Page>
    )
  }

  function overlays() {
    return (
      <>
        {drawer && drawerRow && (
          <PipelineDrawer
            r={drawerRow.r}
            side={side}
            otherId={drawerRow.blocked ? undefined : drawerRow.otherId}
            otherName={drawerRow.otherName}
            state={drawerRow.row.state}
            tab={drawer.tab}
            onTab={(t) => setDrawer({ id: drawer.id, tab: t })}
            resume={!asked && drawerRow.r.studentResumeUrl ? { url: drawerRow.r.studentResumeUrl, name: `${drawerRow.r.student || 'candidate'}_resume.pdf` } : null}
            onClose={() => setDrawer(null)}
          />
        )}
        {resume && <ResumePreview url={resume.url} fileName={resume.name} open onOpenChange={(o) => { if (!o) setResume(null) }} />}
      </>
    )
  }

  return (
    <V3Page>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-title">{asked ? 'My requests' : 'Requests to me'}</h1>
          <p className="t-sub mt-1">{view === 'list' ? lead : asked ? 'Requests you sent.' : 'Requests people sent you.'}</p>
        </div>
        <nav className="seg w-full sm:w-auto lg:hidden" aria-label="Whose requests">
          <Link to="/app/referrals" aria-current={asked ? 'page' : undefined}>My requests</Link>
          <Link to="/app/requests" aria-current={asked ? undefined : 'page'}>Requests to me</Link>
        </nav>
        {asked && <Link to="/app/professionals" viewTransition className="btn-secondary hidden lg:inline-flex">Find professionals</Link>}
      </div>

      <div className="tabs mb-5 mt-6 overflow-x-auto" role="tablist" aria-label="Stage" data-stage-tabs>
        {filters.map((f) => (
          <button key={f.key} type="button" role="tab" className="tab shrink-0" aria-selected={tab === f.key} onClick={() => chooseTab(f.key)}>{f.label}{(view === 'list' || (f.key === 'shortlisted' && !loading)) && f.n > 0 ? <span className="num ml-1.5 text-v3-mute">{f.n}</span> : null}</button>
        ))}
      </div>

      {view === 'list' && limited && (
        <div className="notice mb-5" role="status">
          <p className="notice-text">{asked ? 'You have sent 5 requests today, which is the daily limit. You can ask again tomorrow.' : 'You are not taking new requests right now. The requests below still work.'}</p>
          <Link to={asked ? '/app/professionals' : '/app/profile'} className="btn-secondary shrink-0">{asked ? 'See who is active' : 'Take requests again'}</Link>
        </div>
      )}

      {view !== 'loading' && view !== 'error' && hidden && !limited && (
        <div className="notice mb-5" role="status" data-hidden-notice={hidden}>
          <p className="notice-text">{hidden === 'incomplete' ? 'People cannot find you yet. Your profile shows in Find professionals once it has your company and job title.' : 'You are hidden from Find professionals because requests have waited more than a week. Answer the requests below and you are listed again.'}</p>
          {hidden === 'incomplete' && <Link to="/app/profile" className="btn-secondary shrink-0">Add my company</Link>}
        </div>
      )}

      {view === 'loading' && <SkelRows count={4} label="Loading requests" />}

      {tab === 'shortlisted' && view !== 'loading' && view !== 'error' && (
        shortlist.length > 0 ? (
          <ul className="list" data-shortlist>
            {shortlist.map((p) => (
              <li key={p.id} className="item grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-8">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={p.name} />
                  <div className="min-w-0">
                    <p className="t-strong truncate"><Link to={profileUrl('professional', p.id, p.slug)} className="hover:underline">{p.name}</Link></p>
                    <p className="t-sub truncate">{p.designation}{p.designation && p.company ? ' at ' : ''}{p.company && <CompanyName name={p.company} logoUrl={p.companyLogoUrl} />}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Link to={`/app/request-referral/${p.id}`} className="btn-calm flex-1 sm:w-44 sm:flex-none">Ask for a referral</Link>
                  <button type="button" className="btn-ghost btn-edge" onClick={() => toggleBookmark(p.id)} aria-label={`Remove ${p.name} from your shortlist`}>Remove</button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty">
            <p className="t-head">Nobody shortlisted</p>
            <p className="t-sub mx-auto mt-1 max-w-sm">Save a person in Find professionals and they wait here until you are ready to ask.</p>
            <Link to="/app/professionals" className="btn-primary mt-6">Find professionals</Link>
          </div>
        )
      )}

      {tab !== 'shortlisted' && view === 'list' && shown.length > 0 && (
        <div className="list overflow-hidden lg:grid lg:grid-cols-[360px_minmax(0,1fr)]">
          <ul className="lg:border-r lg:border-v3-line" aria-label={asked ? 'My requests' : 'Requests to me'}>
            {shown.map((x) => {
              const active = !compact && picked?.r.id === x.r.id
              return (
                <li key={x.r.id} className="border-b border-v3-line last:border-b-0" data-stage={x.stage}>
                  <button type="button" aria-current={active || undefined} onClick={() => choose(x.r.id)} data-open-request className={cn('flex w-full items-start gap-3 px-4 py-4 text-left transition-colors duration-fast focus-visible:-outline-offset-2', active ? 'bg-v3-grey shadow-[inset_2px_0_0_var(--v3-brand)]' : 'hover:bg-v3-grey')}>
                    <Avatar name={x.otherName || '?'} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-3">
                        <span className="t-strong truncate">{asked ? x.r.role || 'Open role' : x.otherName || 'Someone'}</span>
                        <span className="t-meta shrink-0">{shortDate(x.r.createdAt, x.r.date)}</span>
                      </span>
                      <span className="t-sub block truncate">{asked ? [x.otherName, x.company].filter(Boolean).join(', ') || 'A referrer' : x.r.role || 'Open role'}</span>
                      <span className="mt-2 flex flex-wrap items-center gap-2">
                        <StatusBadge status={x.row.warn ? 'pending' : PILL[x.stage]} label={x.row.state} />
                        {x.unread > 0 && <span className="text-[13px] font-medium text-v3-accent">{x.unread} new message{x.unread === 1 ? '' : 's'}</span>}
                      </span>
                    </span>
                    <ChevronRight className="mt-0.5 size-[18px] shrink-0 text-v3-field lg:hidden" strokeWidth={1.75} aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
          {!compact && picked && <div className="min-w-0 !border-t-0 p-7"><div className="sticky top-7">{detail(picked)}</div></div>}
        </div>
      )}

      {tab !== 'shortlisted' && view === 'list' && shown.length === 0 && (
        <div className="empty">
          <p className="t-head">{tab === 'active' ? 'Nothing active' : 'Nothing at this stage'}</p>
          <p className="t-sub mx-auto mt-1 max-w-sm">{tab === 'active' ? 'Requests that have ended are under Applied and Closed.' : 'Requests show here when they reach this stage.'}</p>
        </div>
      )}

      {tab !== 'shortlisted' && view === 'empty' && (
        <div className="empty">
          <p className="t-head">{asked ? 'You have not asked anyone yet' : 'Nobody has asked you yet'}</p>
          <p className="t-sub mx-auto mt-1 max-w-sm">{asked ? 'Pick a person at a company you want to join. A request takes about two minutes. A chat message on its own is not a request, so it does not show here.' : 'Requests appear here when someone asks you. Check that your company and job title are filled in.'}</p>
          <Link to={asked ? '/app/professionals' : '/app/profile'} className="btn-primary mt-6">{asked ? 'Find professionals' : 'Check my profile'}</Link>
        </div>
      )}

      {view === 'error' && (
        <div className="empty" role="alert">
          <p className="t-head">Your requests did not load</p>
          <p className="t-sub mt-1">Check your connection. Your requests are safe.</p>
          <button type="button" className="btn-secondary mt-6" onClick={() => window.location.reload()}>Try again</button>
        </div>
      )}

      {!asked && me?.openForReferrals && !hidden && view !== 'loading' && view !== 'error' && (
        <div className="mt-8 border-t border-v3-line pt-6"><ShareReferrer id={me.id} slug={me.slug} company={me.company} /></div>
      )}

      {overlays()}
      <PreviewBar enabled={enabled} forced={forced} states={STATES} />
    </V3Page>
  )
}
