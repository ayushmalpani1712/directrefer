import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { profileUrl } from '@/data/constants'
import { isConfirmed } from '@/lib/requestRows'
import { boardName, fetchBoard, fetchOptIn, saveOptIn, type Board, type OptIn } from '@/lib/topReferrers'
import { Avatar, CompanyName, SkelRows, V3Page } from '@/components/v3/parts'
import { PreviewBar, usePreviewState } from '@/components/v3/preview'
import { replyText } from './feedText'

const STATES = ['loading', 'empty', 'error', 'limit'] as const
const PERIODS = [{ key: 90, label: 'Last 90 days' }, { key: 0, label: 'All time' }] as const
const SITE = 'https://www.directrefer.in'

function replyShort(hours: number | null | undefined): string {
  return hours === null || hours === undefined ? 'None yet' : replyText(hours).replace('replies in ', '')
}

function downloadCard(lines: { name: string; role: string; stats: string; url: string }) {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 630
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const font = (weight: number, size: number) => `${weight} ${size}px "Hanken Grotesk Variable", system-ui, sans-serif`
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 1200, 630)
  ctx.strokeStyle = '#e7e9ef'
  ctx.lineWidth = 2
  ctx.strokeRect(41, 41, 1118, 548)
  ctx.fillStyle = '#5d6277'
  ctx.font = font(400, 28)
  ctx.fillText('DirectRefer', 96, 132)
  ctx.fillStyle = '#090c25'
  ctx.font = font(600, 64)
  ctx.fillText(lines.name, 96, 290)
  ctx.fillStyle = '#5d6277'
  ctx.font = font(400, 36)
  ctx.fillText(lines.role, 96, 348)
  ctx.fillStyle = '#090c25'
  ctx.font = font(500, 40)
  ctx.fillText(lines.stats, 96, 456)
  ctx.fillStyle = '#5d6277'
  ctx.font = font(400, 28)
  ctx.fillText(lines.url, 96, 520)
  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = 'directrefer-card.png'
  a.click()
}

export default function TopReferrers() {
  const { requests, professionals, student } = useApp()
  const { user } = useAuth()
  const { enabled, forced } = usePreviewState(STATES)
  const [period, setPeriod] = useState<number>(90)
  const [board, setBoard] = useState<Board | null>(null)
  const [failed, setFailed] = useState(false)
  const [optIn, setOptIn] = useState<OptIn | null>(null)
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let live = true
    setBoard(null)
    setFailed(false)
    fetchBoard(period).then((b) => { if (live) setBoard(b) }).catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [period, reload])

  useEffect(() => {
    if (!user?.id) return
    let live = true
    fetchOptIn(user.id).then((o) => { if (live) setOptIn(o) }).catch(() => { if (live) setOptIn({ state: 'unsupported' }) })
    return () => { live = false }
  }, [user?.id])

  const me = professionals.find((p) => p.id === user?.id)
  const card = useMemo(() => {
    const received = requests.filter((r) => r.professionalId === user?.id)
    const answered = received.filter((r) => r.status !== 'requested' && r.status !== 'under_review' && r.status !== 'expired' && r.status !== 'withdrawn').length
    const missed = received.filter((r) => r.status === 'expired').length
    return { confirmed: received.filter((r) => isConfirmed(r.status)).length, answered, total: answered + missed }
  }, [requests, user?.id])

  const paused = forced === 'limit' || (!!me && !me.openForReferrals)
  const logos = new Map(professionals.filter((p) => p.slug && p.companyLogoUrl).map((p) => [p.slug as string, p.companyLogoUrl as string]))
  const on = optIn?.state === 'ready' && optIn.on
  const visible = on && !paused
  const view = forced === 'loading' || (!board && !failed) ? 'loading'
    : forced === 'error' || failed ? 'error'
      : forced === 'empty' || !board?.open || board.rows.length === 0 ? 'empty'
        : 'list'
  const name = boardName(student.name || me?.name || '')
  const link = me ? `${SITE}${profileUrl('professional', me.id, me.slug)}` : SITE
  const stats = `${card.confirmed} confirmed${me?.avgReplyHours != null ? `, ${replyText(me.avgReplyHours)}` : ''}`
  const role = [me?.designation, me?.company].filter(Boolean).join(', ')

  const toggle = useCallback(async () => {
    if (!user?.id || optIn?.state !== 'ready' || saving) return
    const next = !optIn.on
    setSaving(true)
    setOptIn({ state: 'ready', on: next })
    const ok = await saveOptIn(user.id, next)
    setSaving(false)
    if (!ok) setOptIn({ state: 'ready', on: !next })
    else setReload((n) => n + 1)
  }, [user?.id, optIn, saving])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <V3Page>
      <h1 className="t-title [.mobile-shell_&]:sr-only">Top referrers</h1>
      <p className="t-sub mt-1 max-w-xl">Ranked by referrals the other person confirmed. Nobody is listed unless they choose to be.</p>

      <div className="mt-6 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_304px]">
        <section aria-labelledby="board" className="min-w-0">
          <h2 id="board" className="sr-only">Board</h2>
          <div className="flex items-center justify-between gap-4 border-b border-v3-line">
            <div className="-mb-px flex gap-6" role="tablist" aria-label="Period">
              {PERIODS.map((p) => (
                <button key={p.key} type="button" role="tab" className="tab" aria-selected={period === p.key} onClick={() => setPeriod(p.key)}>{p.label}</button>
              ))}
            </div>
            {view === 'list' && <p className="t-meta">Confirmed referrals</p>}
          </div>

          {view === 'list' && board && (
            <ol className="list mt-5">
              {board.rows.map((r, i) => (
                <li key={`${r.slug ?? r.name}-${i}`} className="item grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-4 first:rounded-t-xl last:rounded-b-xl" data-rank={i + 1}>
                  <span className="t-meta">{i + 1}</span>
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={r.name} className={i < 3 ? 'size-11 text-sm' : undefined} />
                    <div className="min-w-0">
                      <p className="t-strong truncate">{r.name}{r.is_me && <span className="t-meta"> You</span>}</p>
                      <p className="t-meta mt-0.5">
                        <span className="block truncate sm:inline">{r.company && <CompanyName name={r.company} logoUrl={r.slug ? logos.get(r.slug) : undefined} />}{r.company && r.reply_hours != null ? ', ' : ''}{r.reply_hours != null ? replyText(r.reply_hours) : ''}{!r.company && r.reply_hours == null ? 'Referrer' : ''}</span>
                        <span className="hidden sm:inline">. </span>
                        <span className="mt-0.5 block sm:mt-0 sm:inline">{r.work_email_checked ? 'Work email checked' : 'Work email not checked'}</span>
                      </p>
                    </div>
                  </div>
                  <span className={`num text-right font-semibold tracking-tight ${i < 3 ? 'text-2xl' : 'text-base'}`} aria-label={`${r.confirmed} confirmed referrals`}>{r.confirmed}</span>
                </li>
              ))}
            </ol>
          )}

          {view === 'loading' && <SkelRows count={5} label="Loading the board" />}

          {view === 'empty' && (
            <div className="empty mt-5">
              <p className="t-head">The board is not open yet</p>
              <p className="t-sub mx-auto mt-1 max-w-sm">
                It opens when <span className="num">{board?.needed ?? 5}</span> people have a confirmed referral.
                {board?.qualified != null && <> <span className="num">{board.qualified}</span> so far.</>}
              </p>
              <Link to="/app/requests" className="btn-secondary mt-6">See requests waiting on me</Link>
            </div>
          )}

          {view === 'error' && (
            <div className="empty mt-5" role="alert">
              <p className="t-head">The board did not load</p>
              <p className="t-sub mt-1">Check your connection. Your scorecard is not affected.</p>
              <button type="button" className="btn-secondary mt-6" onClick={() => setReload((n) => n + 1)}>Try again</button>
            </div>
          )}

          <h2 className="t-head mt-12">How the board works</h2>
          <dl className="list mt-4 px-5">
            <div className="grid gap-1 py-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-6"><dt className="t-strong">What counts</dt><dd className="t-sub">A referral counts only when the person who asked confirms it. Signing in, accepting and messaging earn nothing.</dd></div>
            <div className="grid gap-1 py-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-6"><dt className="t-strong">Fair play</dt><dd className="t-sub">The same two people count once a month. Confirming accounts must be at least <span className="num">7</span> days old.</dd></div>
            <div className="grid gap-1 py-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-6"><dt className="t-strong">Privacy</dt><dd className="t-sub">Listing is off until you switch it on. It shows your first name, company and your numbers. You can leave at any time.</dd></div>
          </dl>
        </section>

        <aside aria-labelledby="mine" className="min-w-0 lg:pt-[61px]">
          <h2 id="mine" className="t-head">Your scorecard</h2>
          {forced === 'loading' ? (
            <div className="mt-4 rounded-xl border border-v3-line p-5" aria-busy="true" aria-label="Loading your scorecard"><span className="skel h-3 w-32" /><span className="skel mt-3 h-6 w-48" /></div>
          ) : (
            <dl className="mt-4 grid grid-cols-3 gap-4 rounded-xl border border-v3-line p-5">
              <div><dt className="t-meta">Confirmed</dt><dd className="num mt-1 text-xl font-semibold leading-7 tracking-tight">{card.confirmed}</dd></div>
              <div><dt className="t-meta">Usual reply</dt><dd className="num mt-1 text-xl font-semibold leading-7 tracking-tight">{replyShort(me?.avgReplyHours)}</dd></div>
              <div><dt className="t-meta">Answered</dt><dd className="num mt-1 text-xl font-semibold leading-7 tracking-tight">{card.total > 0 ? `${card.answered} of ${card.total}` : 'None yet'}</dd></div>
            </dl>
          )}

          {paused ? (
            <div className="border-b border-v3-line py-4" role="status">
              <p className="t-body">You are hidden from the board while you are not taking requests.</p>
              <p className="mt-1"><Link to="/app/profile" className="link link-tap">Take requests again</Link></p>
            </div>
          ) : optIn?.state === 'no_profile' ? (
            <div className="border-b border-v3-line py-4">
              <p className="t-body">Switch on referrals in your profile to join the board.</p>
              <p className="mt-1"><Link to="/app/profile" className="link link-tap">Open my profile</Link></p>
            </div>
          ) : (
            <div className="flex items-center gap-4 border-b border-v3-line py-2">
              <div className="min-w-0 flex-1">
                <p className="t-strong" id="optin-label">Show me on this board</p>
                <p className="t-meta mt-1">{optIn?.state === 'unsupported' ? 'Opens with the next update.' : 'Off by default. Change it any time.'}</p>
              </div>
              <button type="button" role="switch" aria-checked={on} aria-labelledby="optin-label" disabled={optIn?.state !== 'ready' || saving} onClick={toggle} className="group grid size-11 shrink-0 place-items-center disabled:cursor-not-allowed">
                <span className="relative block h-6 w-10 rounded-full border border-v3-edge-strong bg-v3-canvas transition-colors duration-150 group-aria-checked:border-v3-brand group-aria-checked:bg-v3-brand">
                  <span className="absolute left-[3px] top-[3px] size-4 rounded-full bg-v3-mute transition-transform duration-150 group-aria-checked:translate-x-4 group-aria-checked:bg-white" />
                </span>
              </button>
            </div>
          )}

          {visible && (
            <div className="pt-6">
              <h2 className="t-head">Share your card</h2>
              <div className="mt-4 rounded-xl border border-v3-line p-5 shadow-xs">
                <p className="t-meta">DirectRefer</p>
                <p className="t-strong mt-4">{name}</p>
                {role && <p className="t-sub">{role}</p>}
                <p className="t-body num mt-4">{stats}</p>
                <p className="t-meta mt-1 break-all">{link.replace('https://', '')}</p>
              </div>
              <div className="mt-4 flex items-center gap-1">
                <button type="button" className="btn-primary flex-1" onClick={copy}>{copied ? 'Link copied' : 'Copy link'}</button>
                <button type="button" className="btn-ghost btn-edge" onClick={() => downloadCard({ name, role, stats, url: link.replace('https://', '') })}>Download</button>
              </div>
            </div>
          )}
        </aside>
      </div>
      <PreviewBar enabled={enabled} forced={forced} states={STATES} />
    </V3Page>
  )
}
