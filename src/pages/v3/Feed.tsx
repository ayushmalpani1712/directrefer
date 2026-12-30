import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { type Professional, profileUrl } from '@/data/constants'
import { activeBucket, activeLabel } from '@/lib/lastActive'
import { canTakeRequest, slotsLeft } from '@/lib/professionalRules'
import { searchProfessionals } from '@/lib/professionalSearch'
import { REFERRAL_NEED_LABEL } from '@/lib/referralNeeds'
import { companyFromSearch, requestCompanyReferrer } from '@/lib/companyDemand'
import { Avatar, CompanyName, SkelRows, Tick, V3Page, firstName, plural } from '@/components/v3/parts'
import { PreviewBar, usePreviewState } from '@/components/v3/preview'
import { SafetyMenu } from '@/components/SafetyMenu'
import { CanYouRefer } from '@/components/CanYouRefer'
import { FindMode } from '@/components/v3/FindMode'
import { KpiStrip } from '@/components/v3/KpiStrip'
import { cn } from '@/lib/utils'
import { RequestSheet, SHEET_STATES, type SheetState } from './RequestSheet'
import { nextMonthStart, replyFact } from './feedText'

const FEED_STATES = ['loading', 'empty', 'error', 'limit'] as const
const ALL_STATES = [...FEED_STATES, 'sent'] as const
type Filter = 'all' | 'week' | 'freshers'
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Everyone' },
  { key: 'week', label: 'Active this week' },
  { key: 'freshers', label: 'Open to freshers' },
]
const NO_FILTERS = { company: [] as string[], skill: [] as string[], location: [] as string[], sort: 'best_match' }

function needsText(p: Professional): string {
  const parts = [...(p.referralNeeds ?? []).map((n) => REFERRAL_NEED_LABEL[n].toLowerCase().replace('job id', 'job ID').replace('linkedin', 'LinkedIn')), 'resume']
  return `Needs ${parts.join(', ')}`
}

function Row({ p, limited, saved, onSave, search }: { p: Professional; limited: boolean; saved: boolean; onSave: () => void; search: string }) {
  const paused = !p.openForReferrals
  const full = !paused && !canTakeRequest(p)
  const label = paused ? 'Paused' : activeLabel(p.lastActiveDays)
  const week = !paused && activeBucket(p.lastActiveDays) === 'week'
  const left = paused ? 'not taking requests' : `${slotsLeft(p)} of ${p.maxPerMonth} left${full ? ` until ${nextMonthStart()}` : ''}`
  const fact = replyFact(p)
  const status = paused ? 'Paused' : full ? 'Full this month' : limited ? 'Daily limit reached' : null
  return (
    <li className="item grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_auto] lg:items-center lg:gap-8">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={p.name} />
        <div className="min-w-0">
          <p className="t-strong truncate"><Link to={profileUrl('professional', p.id, p.slug)} className="hover:underline">{p.name}</Link></p>
          <p className="t-sub truncate">{p.designation}{p.designation && p.company ? ' · ' : ''}{p.company && <CompanyName name={p.company} logoUrl={p.companyLogoUrl} />}{p.location ? ` · ${p.location}` : ''}</p>
        </div>
      </div>
      <div className="min-w-0 pl-12 lg:pl-0">
        <p className="t-meta">
          {label && <><span className={week ? 'text-v3-ink' : undefined}>{label}</span> · </>}
          {!paused && fact && <>{fact} · </>}
          {left}
        </p>
        <p className="t-meta mt-1">
          {p.openToFreshers && <><span className="block text-v3-ink sm:inline" data-open-to-freshers>Open to freshers</span><span className="hidden sm:inline"> · </span></>}
          {p.verified && <><span className="block sm:inline"><Tick /><span className="text-v3-ink">Work email checked</span></span><span className="hidden sm:inline"> · </span></>}
          <span className="mt-1 block sm:mt-0 sm:inline">{needsText(p)}</span>
        </p>
      </div>
      <div className="flex items-center gap-1 pl-12 lg:justify-end lg:pl-0">
        {status
          ? <p className="t-meta flex h-11 flex-1 items-center sm:h-10 lg:w-44 lg:flex-none lg:justify-end">{status}</p>
          : <Link to={{ pathname: `/app/request-referral/${p.id}`, search }} className="btn-calm flex-1 lg:w-44 lg:flex-none" aria-label={`Ask ${p.name} for a referral`}>Ask for a referral</Link>}
        <button type="button" className="btn-ghost btn-edge w-16 justify-end" aria-pressed={saved} aria-label={saved ? `Remove ${p.name} from saved` : `Save ${p.name}`} onClick={onSave}>{saved ? 'Saved' : 'Save'}</button>
        <SafetyMenu targetId={p.id} targetName={p.name} className="text-v3-mute hover:text-v3-ink" />
      </div>
    </li>
  )
}

export default function Feed() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { visibleProfessionals, loading, bookmarks, toggleBookmark, canSendReferral, requests } = useApp()
  const { user } = useAuth()
  const { enabled, forced } = usePreviewState(id ? SHEET_STATES : ALL_STATES)
  const [filter, setFilter] = useState<Filter>('all')
  const [asked, setAsked] = useState<Record<string, boolean>>({})
  const [asking, setAsking] = useState(false)
  const q = params.get('q') ?? ''
  const setQ = (value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set('q', value)
    else next.delete('q')
    setParams(next, { replace: true })
  }

  const moveId = params.get('move')
  const moving = useMemo(() => (moveId ? requests.find((r) => r.id === moveId && r.requesterId === user?.id && (r.status === 'requested' || r.status === 'under_review')) : undefined), [moveId, requests, user?.id])
  const stopMoving = () => {
    const next = new URLSearchParams(params)
    next.delete('move')
    setParams(next, { replace: true })
  }
  const people = useMemo(() => {
    const others = visibleProfessionals.filter((p) => p.id !== user?.id && p.id !== moving?.professionalId)
    const ranked = searchProfessionals(others, { q: '', ...NO_FILTERS })
    const order = (p: Professional) => (!p.openForReferrals ? 2 : canTakeRequest(p) ? 0 : 1)
    return [...ranked].sort((a, b) => order(a) - order(b))
  }, [visibleProfessionals, user?.id, moving?.professionalId])
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    return people.filter((p) =>
      (filter === 'all' || (filter === 'week' && p.openForReferrals && activeBucket(p.lastActiveDays) === 'week') || (filter === 'freshers' && p.openToFreshers === true))
      && (!term || [p.name, p.designation, p.company, p.location, ...p.skills].join(' ').toLowerCase().includes(term)))
  }, [people, q, filter])

  const feedForced = id ? null : (forced as (typeof ALL_STATES)[number] | null)
  const view = feedForced === 'loading' || (loading && people.length === 0) ? 'loading'
    : feedForced === 'error' ? 'error'
      : feedForced === 'empty' || people.length === 0 ? 'empty'
        : 'list'
  const limited = !canSendReferral || feedForced === 'limit'
  const knownCompanies = useMemo(() => people.map((p) => p.company).filter(Boolean), [people])
  const wanted = view === 'list' && shown.length === 0 && user?.id ? companyFromSearch(q, knownCompanies) : null
  const wantedKey = wanted?.toLowerCase() ?? ''
  const search = params.toString() ? `?${params.toString()}` : ''
  const sheetPro = id ? visibleProfessionals.find((p) => p.id === id) : undefined

  const askForCompany = async () => {
    if (!wanted || asking) return
    setAsking(true)
    const outcome = await requestCompanyReferrer(wanted)
    setAsking(false)
    if (outcome === 'saved' || outcome === 'already') setAsked((prev) => ({ ...prev, [wantedKey]: true }))
    else toast.error(outcome === 'limit' ? 'You have asked for many companies today. Try again tomorrow.' : 'That did not save. Check your connection and try again.')
  }
  const clear = () => { setFilter('all'); setQ('') }

  return (
    <V3Page>
      <FindMode mode="get" className="mb-6" />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="t-title [.mobile-shell_&]:sr-only">Get a referral</h1>
          <p className="t-sub mt-1">People who can refer you inside their company.</p>
        </div>
        <div className="w-full sm:w-72">
          <label className="sr-only" htmlFor="feed-q">Search by company, role, city or skill</label>
          <input id="feed-q" type="search" className="field" placeholder="Search company, role, city or skill" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <KpiStrip />
      <div className="mt-6 empty:hidden"><CanYouRefer /></div>

      <div className="mt-6 flex items-center justify-between gap-4 border-b border-v3-line">
        <div className="-mb-px flex gap-6 overflow-x-auto" role="tablist" aria-label="Show">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" role="tab" className="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)}>{f.label}</button>
          ))}
        </div>
        <p className="t-meta hidden shrink-0 sm:block" aria-live="polite">{view === 'list' ? plural(shown.length, 'person', 'people') : ''}</p>
      </div>

      {moving && view !== 'loading' && view !== 'error' && (
        <div className="notice border-t-0" role="status" data-moving>
          <p className="notice-text">Moving your request for <span className="text-v3-ink">{moving.role}</span>. Pick someone below. Your request to {firstName(moving.professionalName, 'the first person')} is withdrawn only when the new one is sent.</p>
          <button type="button" className="btn-secondary shrink-0" onClick={stopMoving}>Keep it as it is</button>
        </div>
      )}

      {view === 'list' && limited && (
        <div className="notice border-t-0" role="status">
          <p className="notice-text">You have sent <span className="num">5</span> requests today, which is the daily limit. You can ask again tomorrow. Saving people still works.</p>
          <Link to="/app/referrals" className="btn-secondary shrink-0">See my requests</Link>
        </div>
      )}

      {view === 'loading' && <SkelRows count={5} label="Loading people" />}

      {view === 'list' && shown.length > 0 && (
        <ul className="list border-t-0">
          {shown.map((p) => (
            <Row key={p.id} p={p} limited={limited} saved={bookmarks.includes(p.id)} onSave={() => toggleBookmark(p.id)} search={search} />
          ))}
        </ul>
      )}

      {view === 'list' && shown.length === 0 && (
        <div className="empty border-t-0">
          <p className="t-head">{wanted ? (asked[wantedKey] ? `Noted. We will look for someone at ${wanted}` : `Nobody at ${wanted} yet`) : 'Nobody matches that'}</p>
          <p className="t-sub mx-auto mt-1 max-w-sm">{wanted ? (asked[wantedKey] ? 'These requests tell us which company to bring people from next.' : 'Tell us you want a referrer there, so we know which company to bring people from next.') : 'Try a company name on its own.'}</p>
          <div className={cn('mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row')}>
            {wanted && !asked[wantedKey] && <button type="button" className="btn-primary max-w-full" disabled={asking} onClick={askForCompany}><span className="truncate">{asking ? 'Saving…' : `Ask for a referrer at ${wanted}`}</span></button>}
            <button type="button" className="btn-secondary" onClick={clear}>Clear search and filters</button>
          </div>
        </div>
      )}

      {view === 'empty' && (
        <div className="empty border-t-0">
          <p className="t-head">No one is listed yet</p>
          <p className="t-sub mx-auto mt-1 max-w-sm">People appear here when they switch on referrals. If you work somewhere, you can be the first.</p>
          <Link to="/app/profile" className="btn-primary mt-6">Offer referrals at my company</Link>
        </div>
      )}

      {view === 'error' && (
        <div className="empty border-t-0" role="alert">
          <p className="t-head">This list did not load</p>
          <p className="t-sub mt-1">Check your connection. Nothing you saved is lost.</p>
          <button type="button" className="btn-secondary mt-6" onClick={() => window.location.reload()}>Try again</button>
        </div>
      )}

      {id && <RequestSheet key={id} pro={sheetPro} moveFrom={moving} loading={loading} forced={forced as SheetState | null} onClose={() => navigate({ pathname: '/app/professionals', search })} />}
      <PreviewBar enabled={enabled} forced={forced} states={id ? SHEET_STATES : FEED_STATES} />
    </V3Page>
  )
}
