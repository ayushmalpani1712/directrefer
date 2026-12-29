import { memo, useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ArrowRight, BadgeCheck, Bookmark, BookmarkCheck, Building2, ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react'
import { toast } from 'sonner'
import { LIST_CARD, LIST_STACK, Button, EmptyState, Modal, NativeSelect, Surface, TextInput } from '@/components/ds'
import { CompanyChip, GAvatar } from '@/components/ui-kit'
import { companyLogo } from '@/lib/companyLogo'
import { REFERRAL_NEED_LABEL } from '@/lib/referralNeeds'
import { activeBucket, activeLabel } from '@/lib/lastActive'
import { MatchScore } from '@/components/MatchScore'
import { canTakeRequest, showMatchPill } from '@/lib/professionalRules'
import { FacetPicker, facetOptions } from '@/components/search/FacetPicker'
import { LoadMore, useProgressive } from '@/components/search/ProgressiveList'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { type Professional, profileUrl } from '@/data/constants'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import { PRO_SORTS, searchProfessionals } from '@/lib/professionalSearch'
import { findMatchesForJobSeeker, type MatchResult } from '@/lib/v2/matching'
import { cn } from '@/lib/utils'
import { companyFromSearch, demandCompanyName, requestCompanyReferrer } from '@/lib/companyDemand'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Chip, ChipCount, PeopleSearchBar, RowSkeletons, SkillTags } from '@/pages/peopleSearchParts'

function FacetMenu({ title, options, selected, onChange }: { title: string; options: { value: string; count?: number }[]; selected: string[]; onChange: (next: string[]) => void }) {
  if (options.length === 0) return null
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Chip active={selected.length > 0} className="hidden md:inline-flex" aria-label={selected.length ? `${title}, ${selected.length} selected` : title}>
          {title}
          {selected.length > 0 && <ChipCount n={selected.length} />}
          <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
        </Chip>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-[22rem] w-64 overflow-y-auto p-3">
        <FacetPicker title={title} options={options} selected={selected} onChange={onChange} />
      </PopoverContent>
    </Popover>
  )
}

const DEFAULTS = { q: '', company: [] as string[], skill: [] as string[], location: [] as string[], sort: 'best_match' }

const REQUEST_BASE = '/app/request-referral'

function useCanRequest() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const inSeekerSpace = pathname.startsWith('/app/')
  return (p: Professional) => inSeekerSpace && p.id !== user?.id
}

function usualReply(hours: number | null): string {
  if (hours === null) return 'New'
  if (hours < 24) return `${Math.max(1, Math.round(hours))}h`
  return `${Math.max(1, Math.round(hours / 24))}d`
}

function SaveButton({ p, className }: { p: Professional; className?: string }) {
  const { bookmarks, toggleBookmark } = useApp()
  const saved = bookmarks.includes(p.id)
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); toggleBookmark(p.id); toast(saved ? 'Removed from saved' : 'Saved', { duration: 1500 }) }}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${p.name} from saved` : `Save ${p.name}`}
      className={cn('focus-ring relative z-10 flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-[hsl(var(--surface-hover))] hover:text-foreground', className)}
    >
      {saved ? <BookmarkCheck className="size-4 text-primary" /> : <Bookmark className="size-4" />}
    </button>
  )
}

function TrustCell({ score, className }: { score?: number; className?: string }) {
  return (
    <div className={cn('shrink-0 text-right leading-none', className)}>
      {score != null ? (
        <>
          <span className="block font-mono text-[15px] font-semibold tabular-nums">{score}</span>
          <span className="mt-1 block text-[11px] text-muted-foreground">Trust</span>
        </>
      ) : (
        <span className="block font-mono text-xs text-muted-foreground">New</span>
      )}
    </div>
  )
}

function RequestAction({ p, allowed, wide = true }: { p: Professional; allowed: boolean; wide?: boolean }) {
  if (!allowed) return null
  if (!canTakeRequest(p)) return <span className={cn('relative z-10 flex-1 text-center text-xs text-muted-foreground', wide && 'lg:w-[76px] lg:flex-none')}>At capacity</span>
  return (
    <Button asChild variant="secondary" size="sm" className={cn('relative z-10 h-10 flex-1 px-0', wide && 'lg:h-8 lg:w-[76px] lg:flex-none')}>
      <Link to={`${REQUEST_BASE}/${p.id}`} onClick={(e) => e.stopPropagation()} aria-label={`Request a referral from ${p.name}`}>Request</Link>
    </Button>
  )
}

const ProfessionalRow = memo(function ProfessionalRow({
  p, matchResult, wide, matchColumn, selected, onSelect,
}: { p: Professional; matchResult?: MatchResult; wide: boolean; matchColumn?: boolean; selected?: boolean; onSelect?: (id: string) => void }) {
  const canRequest = useCanRequest()(p)
  const role = [p.designation, p.company].filter(Boolean).join(' at ')
  const pill = matchResult && showMatchPill(matchResult)
  const selectable = !!onSelect
  const hasMeta = !!p.location || p.yearsExp > 0 || p.referralsCompleted > 0 || p.trustScore != null
  const active = activeLabel(p.lastActiveDays)
  const activeNow = activeBucket(p.lastActiveDays) === 'week'
  const hasActions = pill || canRequest || (wide && matchColumn)

  return (
    <article
      onClick={selectable ? () => onSelect(p.id) : undefined}
      onFocus={selectable ? () => onSelect(p.id) : undefined}
      aria-current={selectable && selected ? 'true' : undefined}
      className={cn(
        'group relative flex flex-wrap items-center gap-x-3.5 gap-y-3 px-4 py-4 transition-colors duration-150 hover:bg-[hsl(var(--surface-hover))]',
        wide && 'lg:flex-nowrap lg:gap-x-4',
        selectable && 'xl:cursor-pointer',
        selectable && selected && 'xl:bg-primary/[0.05] xl:shadow-[inset_2px_0_0_hsl(var(--primary))] xl:hover:bg-primary/[0.05]',
      )}
    >
      <GAvatar name={p.name} userId={p.id} className={cn('size-10 self-start text-xs', wide && 'lg:self-center')} />
      <div className="min-w-0 flex-1">
        <h3 className="flex items-center gap-1.5 text-[14.5px] font-semibold leading-snug tracking-tight">
          <Link
            to={profileUrl('professional', p.id, p.slug)}
            className={cn('truncate after:absolute after:inset-0 focus-visible:underline focus-visible:outline-none', selectable && 'xl:after:hidden xl:hover:underline')}
          >
            {p.name}
          </Link>
          {p.verified && <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Work email verified" />}
        </h3>
        {role && (
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px] text-muted-foreground">
            {companyLogo(p.company) && <CompanyChip name={p.company} className="size-4 rounded" />}
            <span className="truncate">{role}</span>
          </p>
        )}
        {active && (
          <p className={cn('mt-0.5 flex items-center gap-1.5 text-xs', activeNow ? 'font-medium text-success' : 'text-muted-foreground')}>
            <span className={cn('size-1.5 shrink-0 rounded-full', activeNow ? 'bg-success' : 'bg-muted-foreground/50')} aria-hidden />
            {active}
          </p>
        )}
        {hasMeta && (
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            {p.location && <span className="truncate">{p.location}</span>}
            {p.location && p.yearsExp > 0 && <span aria-hidden>·</span>}
            {p.yearsExp > 0 && <span className="shrink-0"><span className="font-mono tabular-nums">{p.yearsExp}</span> yr{p.yearsExp === 1 ? '' : 's'} experience</span>}
            {(p.location || p.yearsExp > 0) && p.referralsCompleted > 0 && <span aria-hidden>·</span>}
            {p.referralsCompleted > 0 && <span className="shrink-0"><span className="font-mono tabular-nums">{p.referralsCompleted}</span> referred</span>}
            {p.trustScore != null && (
              <span className={cn('flex shrink-0 items-center gap-1.5', wide && 'lg:hidden')}>
                {(p.location || p.yearsExp > 0 || p.referralsCompleted > 0) && <span aria-hidden>·</span>}
                <span>Trust <span className="font-mono font-semibold tabular-nums text-foreground">{p.trustScore}</span></span>
              </span>
            )}
          </p>
        )}
      </div>
      <TrustCell score={p.trustScore} className={cn('hidden w-11', wide && 'lg:order-2 lg:block lg:self-center')} />
      <SaveButton p={p} className={cn('-my-1 -mr-2 self-start', wide && 'lg:order-3 lg:my-0 lg:mr-0 lg:self-center')} />
      <SkillTags skills={p.skills} max={3} oneRow className={cn('basis-full', wide && 'lg:order-1 lg:w-[190px] lg:shrink-0 lg:basis-auto xl:w-[150px] 2xl:w-[200px]')} />
      {hasActions && (
        <div className={cn('flex basis-full items-center gap-3', wide && 'lg:order-4 lg:basis-auto lg:justify-end')}>
          <span className={cn('min-w-0 items-center', pill ? 'flex' : 'hidden', wide && matchColumn && 'lg:flex lg:w-[108px] lg:justify-end')}>{pill && <MatchScore score={matchResult.match_score} confidence={matchResult.confidence} />}</span>
          <RequestAction p={p} allowed={canRequest} wide={wide} />
        </div>
      )}
    </article>
  )
})

export const ProfessionalCard = memo(function ProfessionalCard({ p, matchResult }: { p: Professional; index?: number; matchResult?: MatchResult }) {
  return (
    <div className="h-full overflow-hidden rounded-[24px] border border-[hsl(var(--surface-border))] bg-card">
      <ProfessionalRow p={p} matchResult={matchResult} wide={false} />
    </div>
  )
})

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="px-3 first:pl-0">
      <span className="block font-mono text-lg font-semibold leading-none tabular-nums">{value}</span>
      <span className="mt-2 block text-[11px] leading-tight text-muted-foreground">{label}</span>
    </div>
  )
}

function DetailPanel({ p, matchResult }: { p: Professional; matchResult?: MatchResult }) {
  const canRequest = useCanRequest()(p)
  const role = [p.designation, p.company].filter(Boolean).join(' at ')
  const line = [role, p.location].filter(Boolean).join(' · ')
  const policy = p.referralPolicy?.trim()
  const heading = 'text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground'

  return (
    <aside
      aria-label={`About ${p.name}`}
      className="sticky top-[calc(var(--header-height)+7.75rem)] hidden max-h-[calc(100dvh-var(--header-height)-9rem)] w-[400px] shrink-0 self-start overflow-y-auto rounded-[24px] border border-[hsl(var(--surface-border))] bg-card p-6 xl:block"
    >
      <div className="flex items-start justify-between">
        <GAvatar name={p.name} userId={p.id} className="size-14 text-base" />
        <SaveButton p={p} className="-mr-2 -mt-2" />
      </div>
      <h2 className="mt-4 text-lg font-semibold leading-snug tracking-tight">{p.name}</h2>
      {line && <p className="mt-0.5 text-sm text-muted-foreground">{line}</p>}
      {activeLabel(p.lastActiveDays) && (
        <p className={cn('mt-2 flex items-center gap-1.5 text-[13px]', activeBucket(p.lastActiveDays) === 'week' ? 'font-medium text-success' : 'text-muted-foreground')}>
          <span className={cn('size-1.5 shrink-0 rounded-full', activeBucket(p.lastActiveDays) === 'week' ? 'bg-success' : 'bg-muted-foreground/50')} aria-hidden />
          {activeLabel(p.lastActiveDays)}
        </p>
      )}
      {p.verified && (
        <p className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-primary"><BadgeCheck className="size-4 shrink-0" aria-hidden /> Work email verified</p>
      )}
      {matchResult && showMatchPill(matchResult) && <div className="mt-3"><MatchScore score={matchResult.match_score} confidence={matchResult.confidence} /></div>}

      <div className="mt-5 grid grid-cols-3 divide-x divide-[hsl(var(--surface-border))] border-y border-[hsl(var(--surface-border))] py-3.5">
        <Stat value={p.trustScore ?? 'New'} label="Trust score" />
        <Stat value={p.referralsCompleted} label="People referred" />
        <Stat value={usualReply(p.avgReplyHours)} label="Usual reply" />
      </div>

      {p.openPositions.length > 0 && (
        <>
          <h3 className={cn(heading, 'mt-6')}>Can refer for</h3>
          <SkillTags skills={p.openPositions} max={8} wrap label="Roles they can refer for" className="mt-2.5" />
        </>
      )}
      {p.skills.length > 0 && (
        <>
          <h3 className={cn(heading, 'mt-6')}>Skills</h3>
          <SkillTags skills={p.skills} max={8} wrap className="mt-2.5" />
        </>
      )}
      {(p.referralNeeds?.length ?? 0) > 0 && (
        <>
          <h3 className={cn(heading, 'mt-6')}>What they ask for</h3>
          <p className="mt-2 text-sm leading-relaxed">{['Resume', ...(p.referralNeeds ?? []).map((n) => REFERRAL_NEED_LABEL[n])].join(' · ')}</p>
        </>
      )}
      {policy && (
        <>
          <h3 className={cn(heading, 'mt-6')}>Referral policy</h3>
          <p className="mt-2 line-clamp-6 whitespace-pre-line text-sm leading-relaxed">{policy}</p>
        </>
      )}

      <div className="mt-6 space-y-1.5">
        {canRequest && (canTakeRequest(p) ? (
          <Button asChild size="lg" block className="h-11">
            <Link to={`${REQUEST_BASE}/${p.id}`}>Request a referral <ArrowRight className="size-4" aria-hidden /></Link>
          </Button>
        ) : (
          <Button size="lg" block className="h-11" disabled>At capacity</Button>
        ))}
        <Button asChild variant="ghost" size="lg" block className="text-foreground">
          <Link to={profileUrl('professional', p.id, p.slug)}>View full profile</Link>
        </Button>
      </div>
    </aside>
  )
}

export default function FindProfessionals() {
  const { visibleProfessionals, loading } = useApp()
  const { user } = useAuth()
  const { filters: f, setFilters, resetFilters, activeCount } = useUrlFilters(DEFAULTS)
  const [sheet, setSheet] = useState(false)
  const [matches, setMatches] = useState<MatchResult[]>([])
  const [matchesReady, setMatchesReady] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    if (!user?.id) { setMatchesReady(true); return }
    let cancelled = false
    const giveUp = window.setTimeout(() => { if (!cancelled) setMatchesReady(true) }, 4000)
    findMatchesForJobSeeker(user.id, '00000000-0000-0000-0000-000000000000', 50)
      .then((r) => { if (!cancelled) setMatches(r) })
      .catch(() => {})
      .finally(() => { window.clearTimeout(giveUp); if (!cancelled) setMatchesReady(true) })
    return () => { cancelled = true; window.clearTimeout(giveUp) }
  }, [user?.id])

  const open = useMemo(() => visibleProfessionals.filter((p) => p.openForReferrals), [visibleProfessionals])
  const matchById = useMemo(() => new Map(matches.map((m) => [m.professional_id, m])), [matches])
  const scores = useMemo(() => new Map(matches.map((m) => [m.professional_id, m.match_score])), [matches])
  const results = useMemo(() => searchProfessionals(open, f, scores), [open, f, scores])
  const companies = useMemo(() => facetOptions(open.map((p) => p.company)), [open])
  const skills = useMemo(() => facetOptions(open.flatMap((p) => p.skills)), [open])
  const locations = useMemo(() => facetOptions(open.map((p) => p.location)), [open])
  const { visible, more, showMore, remaining } = useProgressive(results, 24, JSON.stringify(f))
  const facetCount = f.company.length + f.skill.length + f.location.length
  const [asked, setAsked] = useState<Record<string, boolean>>({})
  const [asking, setAsking] = useState(false)
  const [companyBox, setCompanyBox] = useState<string | null>(null)
  const knownCompanies = useMemo(() => visibleProfessionals.map((p) => p.company).filter(Boolean), [visibleProfessionals])
  const canAsk = !!user?.id && results.length === 0
  const wanted = canAsk ? companyFromSearch(f.q, knownCompanies) : null
  const wantedKey = wanted?.toLowerCase() ?? ''
  const typedCompany = companyBox === null ? null : demandCompanyName(companyBox)

  const askForCompany = async (name: string | null) => {
    if (!name || asking) return
    setAsking(true)
    const outcome = await requestCompanyReferrer(name)
    setAsking(false)
    if (outcome === 'saved' || outcome === 'already') {
      setAsked((prev) => ({ ...prev, [name.toLowerCase()]: true }))
      setCompanyBox(null)
      toast.success(outcome === 'saved' ? `Request saved for ${name}` : `You already asked for ${name}`)
    } else if (outcome === 'limit') {
      toast.error('You have asked for many companies today. Try again tomorrow.')
    } else {
      toast.error('Couldn’t save that. Check your connection and try again.')
    }
  }

  const facets = (
    <div className="space-y-6">
      <FacetPicker title="Company" options={companies} selected={f.company} onChange={(company) => setFilters({ company })} />
      <FacetPicker title="Skills" options={skills} selected={f.skill} onChange={(skill) => setFilters({ skill })} />
      <FacetPicker title="Location" options={locations} selected={f.location} onChange={(location) => setFilters({ location })} />
    </div>
  )

  const activeChips = [
    ...f.company.map((v) => ({ key: `c:${v}`, label: v, onToggle: () => setFilters({ company: f.company.filter((x) => x !== v) }) })),
    ...f.skill.map((v) => ({ key: `s:${v}`, label: v, onToggle: () => setFilters({ skill: f.skill.filter((x) => x !== v) }) })),
    ...f.location.map((v) => ({ key: `l:${v}`, label: v, onToggle: () => setFilters({ location: f.location.filter((x) => x !== v) }) })),
  ]

  const selected = results.find((p) => p.id === selectedId) ?? visible[0]

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-[25px] font-semibold leading-tight tracking-tight [.mobile-shell_&]:sr-only">Get a referral</h1>
          <p className="mt-1 [.mobile-shell_&]:mt-0 text-sm text-muted-foreground">
            People at companies you want to join.
          </p>
        </div>
        <Button asChild variant="secondary" size="sm" className="h-10 shrink-0 self-start sm:h-8 sm:self-auto"><Link to="../companies" relative="path"><Building2 className="size-4" aria-hidden /> Browse by company</Link></Button>
      </header>

      <div className="min-w-0">
        <PeopleSearchBar
          search={f.q}
          onSearch={(q) => setFilters({ q })}
          placeholder="Search by name, company or skill"
          count={loading || !matchesReady ? undefined : results.length}
          noun={['professional', 'professionals']}
          anyActive={f.q.trim().length > 0 || activeChips.length > 0}
          onClear={resetFilters}
          sort={
            <>
              <label className="sr-only" htmlFor="pro-sort">Sort by</label>
              <NativeSelect id="pro-sort" value={f.sort} onChange={(e) => setFilters({ sort: e.target.value })} className="h-[46px] w-[8.25rem] min-w-0 shrink-0 sm:w-auto rounded-full font-medium sm:min-w-[10.5rem]">
                {PRO_SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </NativeSelect>
            </>
          }
        >
          <FacetMenu title="Company" options={companies} selected={f.company} onChange={(company) => setFilters({ company })} />
          <FacetMenu title="Skills" options={skills} selected={f.skill} onChange={(skill) => setFilters({ skill })} />
          <FacetMenu title="Location" options={locations} selected={f.location} onChange={(location) => setFilters({ location })} />
          <Chip active={facetCount > 0} className="md:hidden" onClick={() => setSheet(true)} aria-label={facetCount ? `Filters, ${facetCount} selected` : 'Filters'}>
            <SlidersHorizontal className="size-3.5" aria-hidden /> Filters
            {facetCount > 0 && <ChipCount n={facetCount} />}
          </Chip>
          {activeChips.map((c) => (
            <Chip key={c.key} active aria-pressed onClick={c.onToggle}>
              {c.label}
              <X className="size-3 text-muted-foreground" aria-hidden />
            </Chip>
          ))}
        </PeopleSearchBar>

        <div className="mt-2">
          {loading || !matchesReady ? (
            <RowSkeletons />
          ) : wanted ? (
            <Surface>
              <EmptyState
                icon={Building2}
                title={asked[wantedKey] ? `Request saved for ${wanted}` : `No referrers at ${wanted} yet`}
                description={asked[wantedKey]
                  ? 'Thank you. We use these requests to decide which companies to bring referrers from next.'
                  : 'Nobody on DirectRefer matches this search yet. Tell us you want a referrer there, so we know which company to bring people from next.'}
                action={
                  <>
                    {!asked[wantedKey] && (
                      <Button size="lg" loading={asking} onClick={() => askForCompany(wanted)} className="max-w-full">
                        <span className="truncate">Request a referrer at {wanted}</span>
                      </Button>
                    )}
                    <Button variant="secondary" size="lg" onClick={resetFilters}><X className="size-3.5" aria-hidden /> Clear search</Button>
                  </>
                }
              />
            </Surface>
          ) : results.length === 0 ? (
            <Surface>
              <EmptyState
                icon={Search}
                title={open.length === 0 ? 'No professionals open to referrals yet' : 'No one matches these filters'}
                description={open.length === 0 ? 'No professional is open to referrals right now. Check back soon.' : 'Try fewer filters or a broader search.'}
                action={activeCount > 0 || canAsk ? (
                  <>
                    {activeCount > 0 && <Button variant="secondary" size="lg" onClick={resetFilters}><X className="size-3.5" aria-hidden /> Clear filters</Button>}
                    {canAsk && companyBox === null && <Button variant="ghost" size="lg" onClick={() => setCompanyBox('')}><Building2 className="size-4" aria-hidden /> Looking for a company?</Button>}
                  </>
                ) : undefined}
              />
              {canAsk && companyBox !== null && (
                <form
                  className="mx-auto -mt-6 flex w-full max-w-md flex-col gap-2 px-6 pb-10 sm:flex-row"
                  onSubmit={(e) => { e.preventDefault(); void askForCompany(typedCompany) }}
                >
                  <TextInput
                    autoFocus
                    value={companyBox}
                    onChange={(e) => setCompanyBox(e.target.value)}
                    maxLength={80}
                    aria-label="Company name"
                    placeholder="Company name"
                    className="min-w-0 flex-1"
                  />
                  <Button type="submit" size="lg" className="h-11 shrink-0" loading={asking} disabled={!typedCompany}>Request a referrer</Button>
                </form>
              )}
            </Surface>
          ) : (
            <div className="flex items-start gap-5">
              <div className="min-w-0 flex-1 space-y-4">
                <ul className={LIST_STACK}>
                  {visible.map((p) => (
                    <li key={p.id} className={LIST_CARD}>
                      <ProfessionalRow p={p} matchResult={matchById.get(p.id)} wide matchColumn={matches.length > 0} selected={selected?.id === p.id} onSelect={setSelectedId} />
                    </li>
                  ))}
                </ul>
                <LoadMore more={more} onMore={showMore} remaining={remaining} />
              </div>
              {selected && <DetailPanel p={selected} matchResult={matchById.get(selected.id)} />}
            </div>
          )}
        </div>
      </div>

      <Modal
        variant="drawer"
        open={sheet}
        onOpenChange={setSheet}
        title="Filters"
        footer={
          <>
            <Button variant="ghost" onClick={() => setFilters({ company: [], skill: [], location: [] })} disabled={facetCount === 0}>Clear</Button>
            <Button onClick={() => setSheet(false)}>Show {results.length} result{results.length === 1 ? '' : 's'}</Button>
          </>
        }
      >
        {facets}
      </Modal>
    </div>
  )
}
