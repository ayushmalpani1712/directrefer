import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Bookmark, Search } from 'lucide-react'
import { toast } from 'sonner'
import { Chip } from '@/components/ui-kit'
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
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { onboardingFor } from '@/lib/onboarding'
import { Deck, ViewToggle } from '@/components/v3/Deck'
import { ReferrerCard, referrerStrip } from '@/components/v3/PersonCard'
import { DrawerFact, PersonDrawer } from '@/components/v3/PersonDrawer'
import { type FindView, readFindView, saveFindView } from '@/lib/deck'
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
  return `Asks for ${parts.join(', ')}`
}

function Row({ p, limited, saved, onSave, onInspect, search }: { p: Professional; limited: boolean; saved: boolean; onSave: () => void; onInspect: () => void; search: string }) {
  const paused = !p.openForReferrals
  const full = !paused && !canTakeRequest(p)
  const label = paused ? 'Paused' : activeLabel(p.lastActiveDays)
  const week = !paused && activeBucket(p.lastActiveDays) === 'week'
  const free = slotsLeft(p)
  const left = paused ? 'not taking requests' : full ? `full until ${nextMonthStart()}` : `can take ${free} more ${free === 1 ? 'request' : 'requests'} this month`
  const fact = replyFact(p)
  const status = paused ? 'Paused' : full ? 'Full this month' : limited ? 'Daily limit reached' : null
  return (
    <li className="item grid gap-4 transition-colors duration-fast hover:bg-v3-grey lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-8">
      <div className="flex min-w-0 items-start gap-3.5">
        <Avatar name={p.name} className="size-11 text-sm" />
        <div className="min-w-0 flex-1">
          <p className="t-strong truncate"><button type="button" className="-my-3 max-w-full truncate py-3 text-left hover:underline" onClick={onInspect} data-inspect>{p.name}</button></p>
          <p className="t-sub">{p.designation}{p.designation && p.company ? ' at ' : ''}{p.company && <CompanyName name={p.company} logoUrl={p.companyLogoUrl} />}{p.location ? `, ${p.location}` : ''}</p>
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {p.verified && <li><Chip className="bg-v3-ok-soft text-v3-ok">Work email checked</Chip></li>}
            {p.openToFreshers && <li data-open-to-freshers><Chip>Open to freshers</Chip></li>}
            {label && <li><Chip className={week ? 'bg-v3-brand-soft text-v3-accent' : undefined}>{label}</Chip></li>}
          </ul>
          <p className="t-meta mt-2.5">{[!paused && fact ? fact.charAt(0).toUpperCase() + fact.slice(1) : '', left.charAt(0).toUpperCase() + left.slice(1), needsText(p)].filter(Boolean).join('. ')}.</p>
        </div>
      </div>
      <div className="flex items-center gap-1 pl-[58px] lg:justify-end lg:pl-0">
        {status
          ? <p className="t-meta flex h-11 flex-1 items-center sm:h-10 lg:w-44 lg:flex-none lg:justify-end">{status}</p>
          : <Link to={{ pathname: `/app/request-referral/${p.id}`, search }} className="btn-calm flex-1 lg:w-44 lg:flex-none" aria-label={`Ask ${p.name} for a referral`}>Ask for a referral</Link>}
        <button type="button" className="btn-ghost !px-3" aria-pressed={saved} aria-label={saved ? `Remove ${p.name} from saved` : `Save ${p.name}`} onClick={onSave}><Bookmark className={cn('size-[18px]', saved && 'fill-current text-v3-brand')} strokeWidth={1.75} aria-hidden /></button>
        <SafetyMenu targetId={p.id} targetName={p.name} className="text-v3-mute hover:text-v3-ink" />
      </div>
    </li>
  )
}

function ProfileNudge() {
  const { kind, loaded, data } = useOnboardingData()
  if (!loaded || kind !== 'student') return null
  const { items } = onboardingFor(kind, data)
  const done = items.filter((i) => i.done).length
  if (items.length === 0 || done === items.length) return null
  return (
    <p className="t-meta mt-4 !leading-5" data-profile-nudge>
      Your profile is <span className="num">{done}</span> of <span className="num">{items.length}</span> done. People read it before they refer you. <Link to="/app/profile?section=looking" className="link">Finish my profile</Link>
    </p>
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
  const [view, setView] = useState<FindView>(() => readFindView())
  const [inspectId, setInspectId] = useState<string | null>(null)
  const shortlisted = useRef(new Set<string>())
  const chooseView = (next: FindView) => { setView(next); saveFindView(next) }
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
  const state = feedForced === 'loading' || (loading && people.length === 0) ? 'loading'
    : feedForced === 'error' ? 'error'
      : feedForced === 'empty' || people.length === 0 ? 'empty'
        : 'list'
  const limited = !canSendReferral || feedForced === 'limit'
  const knownCompanies = useMemo(() => people.map((p) => p.company).filter(Boolean), [people])
  const term = q.trim().toLowerCase()
  const worksThere = term ? shown.some((p) => p.company.toLowerCase().includes(term)) : false
  const wanted = state === 'list' && !worksThere && user?.id ? companyFromSearch(q, knownCompanies) : null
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
  const canAsk = (p: Professional) => !limited && p.openForReferrals && canTakeRequest(p)
  const inspected = inspectId ? visibleProfessionals.find((p) => p.id === inspectId) : undefined
  const shortlist = (p: Professional) => {
    if (!bookmarks.includes(p.id)) { shortlisted.current.add(p.id); toggleBookmark(p.id) }
    if (canAsk(p)) navigate({ pathname: `/app/request-referral/${p.id}`, search })
    else toast('Saved to Shortlisted in My requests', { duration: 2000 })
  }
  const undoShortlist = (p: Professional) => {
    if (shortlisted.current.delete(p.id) && bookmarks.includes(p.id)) toggleBookmark(p.id)
  }

  return (
    <V3Page>
      <FindMode mode="get" className="mb-5 lg:hidden" />
      <h1 className="t-title">Find professionals</h1>
      <p className="t-sub mt-1">People who can refer you inside their company.</p>

      <div className="relative mt-5">
        <label className="sr-only" htmlFor="feed-q">Search by company, role, city or skill</label>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-v3-mute" strokeWidth={1.75} aria-hidden />
        <input id="feed-q" type="search" className="field !h-[52px] !rounded-xl !pl-11 !text-base shadow-xs" placeholder="Search company, role, city or skill" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" className="pick" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>{f.label}</button>
          ))}
        </div>
        <div className="flex w-full items-center justify-between gap-4 sm:w-auto">
          <p className="t-meta" aria-live="polite">{state === 'list' ? plural(shown.length, 'person', 'people') : ''}</p>
          {state === 'list' && shown.length > 0 && <ViewToggle view={view} onChange={chooseView} className="w-40" />}
        </div>
      </div>

      <ProfileNudge />

      {moving && state !== 'loading' && state !== 'error' && (
        <div className="notice mt-5" role="status" data-moving>
          <p className="notice-text">Moving your request for <span className="text-v3-ink">{moving.role}</span>. Pick someone below. Your request to {firstName(moving.professionalName, 'the first person')} is withdrawn only when the new one is sent.</p>
          <button type="button" className="btn-secondary shrink-0" onClick={stopMoving}>Keep it as it is</button>
        </div>
      )}

      {state === 'list' && limited && (
        <div className="notice mt-5" role="status">
          <p className="notice-text">You have sent <span className="num">5</span> requests today, which is the daily limit. You can ask again tomorrow. Saving people still works.</p>
          <Link to="/app/referrals" className="btn-secondary shrink-0">See my requests</Link>
        </div>
      )}

      {wanted && shown.length > 0 && (
        <div className="notice mt-5" role="status" data-no-company>
          <p className="notice-text"><span className="font-semibold">{asked[wantedKey] ? `Noted. We will look for someone at ${wanted}.` : `Nobody at ${wanted} yet.`}</span> {shown.length === 1 ? 'The person below mentions it in their profile but works' : 'The people below mention it in their profile but work'} somewhere else.</p>
          {!asked[wantedKey] && <button type="button" className="btn-secondary max-w-full shrink-0" disabled={asking} onClick={askForCompany}><span className="truncate">{asking ? 'Saving…' : `Ask for someone at ${wanted}`}</span></button>}
        </div>
      )}

      {state === 'loading' && <div className="mt-5"><SkelRows count={5} label="Loading people" /></div>}

      {state === 'list' && view === 'list' && shown.length > 0 && (
        <ul className="list mt-5 overflow-hidden">
          {shown.map((p) => (
            <Row key={p.id} p={p} limited={limited} saved={bookmarks.includes(p.id)} onSave={() => toggleBookmark(p.id)} onInspect={() => setInspectId(p.id)} search={search} />
          ))}
        </ul>
      )}

      {state === 'list' && view === 'cards' && shown.length > 0 && (
        <Deck
          key={`${filter}|${q}`}
          items={shown}
          nameOf={(p) => p.name}
          render={(p) => <ReferrerCard p={p} />}
          rightLabel={(p) => (canAsk(p) ? 'Shortlist & ask' : 'Shortlist')}
          onShortlist={shortlist}
          onUndo={(p, action) => { if (action === 'shortlist') undoShortlist(p) }}
          onInspect={(p) => setInspectId(p.id)}
          onList={() => chooseView('list')}
          paused={Boolean(id) || Boolean(inspectId)}
        />
      )}

      {state === 'list' && shown.length === 0 && (
        <div className="empty mt-5">
          <p className="t-head">{wanted ? (asked[wantedKey] ? `Noted. We will look for someone at ${wanted}` : `Nobody at ${wanted} yet`) : 'Nobody matches that'}</p>
          <p className="t-sub mx-auto mt-1 max-w-sm">{wanted ? (asked[wantedKey] ? 'These requests tell us which company to bring people from next.' : 'Tell us you want a referral there, so we know which company to bring people from next.') : 'Try a company name on its own.'}</p>
          <div className={cn('mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row')}>
            {wanted && !asked[wantedKey] && <button type="button" className="btn-primary max-w-full" disabled={asking} onClick={askForCompany}><span className="truncate">{asking ? 'Saving…' : `Ask for someone at ${wanted}`}</span></button>}
            <button type="button" className="btn-secondary" onClick={clear}>Clear search and filters</button>
          </div>
        </div>
      )}

      {state === 'empty' && (
        <div className="empty mt-5">
          <p className="t-head">No one is listed yet</p>
          <p className="t-sub mx-auto mt-1 max-w-sm">People appear here when they switch on referrals. If you work somewhere, you can be the first.</p>
          <Link to="/app/profile" className="btn-primary mt-6">Offer referrals at my company</Link>
        </div>
      )}

      {state === 'error' && (
        <div className="empty mt-5" role="alert">
          <p className="t-head">This list did not load</p>
          <p className="t-sub mt-1">Check your connection. Nothing you saved is lost.</p>
          <button type="button" className="btn-secondary mt-6" onClick={() => window.location.reload()}>Try again</button>
        </div>
      )}

      {state !== 'loading' && <div className="mt-5 empty:hidden"><CanYouRefer /></div>}

      {inspected && !id && (
        <PersonDrawer
          name={inspected.name}
          sub={[inspected.designation, inspected.company].filter(Boolean).join(' at ')}
          menu={<SafetyMenu targetId={inspected.id} targetName={inspected.name} className="text-v3-mute hover:text-v3-ink" />}
          onClose={() => setInspectId(null)}
          summary={
            <dl className="mt-4 grid gap-4">
              {inspected.location && <DrawerFact label="Based in">{inspected.location}</DrawerFact>}
              {inspected.bio && <DrawerFact label="About">{inspected.bio}</DrawerFact>}
              {inspected.skills.length > 0 && <DrawerFact label="Knows">{inspected.skills.slice(0, 12).join(', ')}</DrawerFact>}
              {inspected.referralPolicy && <DrawerFact label="How they refer">{inspected.referralPolicy}</DrawerFact>}
              <DrawerFact label="To refer you">{needsText(inspected)}</DrawerFact>
              <p className="t-meta border-t border-v3-line pt-3" data-trust-strip>{inspected.verified && <><Tick /><span className="text-v3-ink">Work email checked</span>, </>}{referrerStrip(inspected).join(', ')}</p>
              <p><Link to={profileUrl('professional', inspected.id, inspected.slug)} className="link link-tap">Open the full profile</Link></p>
            </dl>
          }
          footer={
            <>
              {canAsk(inspected)
                ? <Link to={{ pathname: `/app/request-referral/${inspected.id}`, search }} className="btn-primary flex-1" onClick={() => setInspectId(null)}>Ask for a referral</Link>
                : <p className="t-meta flex-1">{!inspected.openForReferrals ? 'Paused' : limited ? 'Daily limit reached' : 'Full this month'}</p>}
              <button type="button" className="btn-secondary" aria-pressed={bookmarks.includes(inspected.id)} onClick={() => toggleBookmark(inspected.id)}>{bookmarks.includes(inspected.id) ? 'Shortlisted' : 'Shortlist'}</button>
            </>
          }
        />
      )}

      {id && <RequestSheet key={id} pro={sheetPro} moveFrom={moving} loading={loading} forced={forced as SheetState | null} onClose={() => navigate({ pathname: '/app/professionals', search })} />}
      <PreviewBar enabled={enabled} forced={forced} states={id ? SHEET_STATES : FEED_STATES} />
    </V3Page>
  )
}
