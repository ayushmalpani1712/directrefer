import { memo, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { BadgeCheck, Bookmark, BookmarkCheck, Building2, ChevronDown, MapPin, Search, SlidersHorizontal, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button, EmptyState, FilterBar, Modal, NativeSelect, PageHeader, Skeleton, SkillChips, Surface } from '@/components/ds'
import { GAvatar } from '@/components/ui-kit'
import { MatchScore } from '@/components/MatchScore'
import { showMatchPill } from '@/lib/professionalRules'
import { FacetPicker, facetOptions } from '@/components/search/FacetPicker'
import { LoadMore, useProgressive } from '@/components/search/ProgressiveList'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { type Professional, profileUrl } from '@/data/constants'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import { PRO_SORTS, searchProfessionals } from '@/lib/professionalSearch'
import { findMatchesForJobSeeker, type MatchResult } from '@/lib/v2/matching'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

function FacetMenu({ title, options, selected, onChange }: { title: string; options: { value: string; count?: number }[]; selected: string[]; onChange: (next: string[]) => void }) {
  if (options.length === 0) return null
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="secondary" className="hidden md:inline-flex" aria-label={selected.length ? `${title}, ${selected.length} selected` : title}>
          {title}
          {selected.length > 0 && <span className="rounded-full bg-primary px-1.5 font-mono text-2xs font-semibold tabular-nums text-primary-foreground">{selected.length}</span>}
          <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-[22rem] w-64 overflow-y-auto p-3">
        <FacetPicker title={title} options={options} selected={selected} onChange={onChange} />
      </PopoverContent>
    </Popover>
  )
}

const DEFAULTS = { q: '', company: [] as string[], skill: [] as string[], location: [] as string[], sort: 'best_match' }

function trustTone(score: number) {
  if (score >= 80) return 'bg-success'
  if (score >= 50) return 'bg-warning'
  return 'bg-muted-foreground'
}

export const ProfessionalCard = memo(function ProfessionalCard({ p, matchResult }: { p: Professional; index?: number; matchResult?: MatchResult }) {
  const { bookmarks, toggleBookmark } = useApp()
  const saved = bookmarks.includes(p.id)
  const role = [p.designation, p.company].filter(Boolean).join(' at ')

  return (
    <article className="surface surface-interactive group relative flex h-full flex-col p-5">
      <div className="flex items-start gap-3">
        <GAvatar name={p.name} userId={p.id} className="size-11 text-sm" />
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Link to={profileUrl('professional', p.id, p.slug)} className="truncate after:absolute after:inset-0 after:rounded-card focus-visible:outline-none">
              {p.name}
            </Link>
            {p.verified && <BadgeCheck className="size-4 shrink-0 text-primary" aria-label="Work email verified" />}
          </h3>
          {role && <p className="mt-0.5 truncate text-sm text-muted-foreground">{role}</p>}
        </div>
        <button
          type="button"
          onClick={() => { toggleBookmark(p.id); toast(saved ? 'Removed from saved' : 'Saved', { duration: 1500 }) }}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${p.name} from saved` : `Save ${p.name}`}
          className="focus-ring relative z-10 -m-1 flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-[hsl(var(--surface-hover))] hover:text-foreground"
        >
          {saved ? <BookmarkCheck className="size-4 text-primary" /> : <Bookmark className="size-4" />}
        </button>
      </div>

      {(p.location || p.yearsExp > 0) && (
        <p className="mt-3 flex min-w-0 items-center gap-3 text-xs text-muted-foreground">
          {p.location && <span className="inline-flex min-w-0 items-center gap-1"><MapPin className="size-3 shrink-0" aria-hidden /><span className="truncate">{p.location}</span></span>}
          {p.yearsExp > 0 && <span className="shrink-0">{p.yearsExp} yr{p.yearsExp === 1 ? '' : 's'} experience</span>}
        </p>
      )}

      <SkillChips skills={p.skills} max={4} className="mt-3" />

      <div className="flex-1" />

      {(p.trustScore != null || p.referralsCompleted > 0 || showMatchPill(matchResult)) && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[hsl(var(--surface-border))] pt-3 text-xs text-muted-foreground">
          {matchResult && showMatchPill(matchResult) && <MatchScore score={matchResult.match_score} confidence={matchResult.confidence} />}
          {p.trustScore != null && (
            <span className="inline-flex items-center gap-1.5"><span className={cn('size-1.5 rounded-full', trustTone(p.trustScore))} aria-hidden />Trust <span className="font-mono tabular-nums text-foreground">{p.trustScore}</span></span>
          )}
          {p.referralsCompleted > 0 && <span className="inline-flex items-center gap-1"><Users className="size-3" aria-hidden /><span className="font-mono tabular-nums text-foreground">{p.referralsCompleted}</span> referred</span>}
        </div>
      )}
    </article>
  )
})

function CardSkeletons() {
  return (
    <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="surface space-y-3 p-5">
          <div className="flex gap-3"><Skeleton className="size-11 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/2" /></div></div>
          <Skeleton className="h-3 w-1/3" />
          <div className="flex gap-1.5"><Skeleton className="h-5 w-14" /><Skeleton className="h-5 w-16" /><Skeleton className="h-5 w-12" /></div>
        </div>
      ))}
    </div>
  )
}

export default function FindProfessionals() {
  const { visibleProfessionals, loading } = useApp()
  const { user } = useAuth()
  const { filters: f, setFilters, resetFilters, activeCount } = useUrlFilters(DEFAULTS)
  const [sheet, setSheet] = useState(false)
  const [matches, setMatches] = useState<MatchResult[]>([])

  useEffect(() => {
    if (!user?.id) return
    let cancelled = false
    findMatchesForJobSeeker(user.id, '00000000-0000-0000-0000-000000000000', 50)
      .then((r) => { if (!cancelled) setMatches(r) })
      .catch(() => {})
    return () => { cancelled = true }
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Find professionals"
        description={loading ? 'People at companies you want to join.' : `${open.length} professional${open.length === 1 ? '' : 's'} open to referrals.`}
        actions={<Button asChild variant="secondary" size="sm"><Link to="../companies" relative="path"><Building2 className="size-4" aria-hidden /> Browse by company</Link></Button>}
      />

      <div>
        <div className="min-w-0 space-y-5">
          <FilterBar
            search={f.q}
            onSearch={(q) => setFilters({ q })}
            placeholder="Search by name, company or skill"
            chips={activeChips.map((c) => ({ ...c, active: true }))}
            count={loading ? undefined : results.length}
            noun={['professional', 'professionals']}
            onClear={resetFilters}
            trailing={
              <div className="flex gap-2">
                <FacetMenu title="Company" options={companies} selected={f.company} onChange={(company) => setFilters({ company })} />
                <FacetMenu title="Skills" options={skills} selected={f.skill} onChange={(skill) => setFilters({ skill })} />
                <FacetMenu title="Location" options={locations} selected={f.location} onChange={(location) => setFilters({ location })} />
                <Button variant="secondary" className="md:hidden" onClick={() => setSheet(true)} aria-label={facetCount ? `Filters, ${facetCount} selected` : 'Filters'}>
                  <SlidersHorizontal className="size-4" aria-hidden /> Filters
                  {facetCount > 0 && <span className="rounded-full bg-primary px-1.5 font-mono text-2xs font-semibold tabular-nums text-primary-foreground">{facetCount}</span>}
                </Button>
                <label className="sr-only" htmlFor="pro-sort">Sort by</label>
                <NativeSelect id="pro-sort" value={f.sort} onChange={(e) => setFilters({ sort: e.target.value })} className="w-auto min-w-[10.5rem]">
                  {PRO_SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </NativeSelect>
              </div>
            }
          />

          {loading ? (
            <CardSkeletons />
          ) : results.length === 0 ? (
            <Surface>
              <EmptyState
                icon={Search}
                title={open.length === 0 ? 'No professionals open to referrals yet' : 'No one matches these filters'}
                description={open.length === 0 ? 'Check back soon.' : 'Try fewer filters or a broader search.'}
                action={activeCount > 0 ? <Button variant="secondary" size="sm" onClick={resetFilters}><X className="size-3.5" aria-hidden /> Clear filters</Button> : undefined}
              />
            </Surface>
          ) : (
            <>
              <ul className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
                {visible.map((p) => (
                  <li key={p.id}><ProfessionalCard p={p} matchResult={matchById.get(p.id)} /></li>
                ))}
              </ul>
              <LoadMore more={more} onMore={showMore} remaining={remaining} />
            </>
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
