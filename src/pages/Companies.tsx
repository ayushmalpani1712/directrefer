import { useMemo } from 'react'
import { Link } from 'react-router'
import { BadgeCheck, Building2, ChevronRight, MapPin } from 'lucide-react'
import { Button, EmptyState, FilterBar, PageHeader, Skeleton } from '@/components/ds'
import { LoadMore, useProgressive } from '@/components/search/ProgressiveList'
import { useApp } from '@/context/AppContext'
import { ROLE_ROUTE } from '@/data/constants'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import { buildCompanyDirectory, companySearchHref, filterCompanies, type CompanyEntry } from '@/lib/companyDirectory'

const DEFAULTS = { q: '', verified: false }

function monogram(name: string) {
  const words = name.split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase()
}

function Metric({ value, label }: { value: number; label: string }) {
  return (
    <div className="min-w-0 px-1 text-center">
      <div className="font-mono text-sm font-semibold tabular-nums text-foreground">{value}</div>
      <div className="truncate text-[11px] text-muted-foreground">{label}</div>
    </div>
  )
}

function CompanyCard({ c, prefix }: { c: CompanyEntry; prefix: string }) {
  const href = companySearchHref(prefix, c.filterValue)
  return (
    <article className="surface surface-interactive group relative flex h-full flex-col rounded-xl p-5">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-foreground font-mono text-xs font-semibold text-background" aria-hidden>
          {monogram(c.name)}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-1.5 text-[15px] font-semibold tracking-[-0.01em] text-foreground">
            <Link to={href} className="tap-target truncate after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none">{c.name}</Link>
            {c.verified > 0 && <BadgeCheck className="size-4 shrink-0 text-success" aria-label="Has verified professionals" />}
          </h2>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {[c.industry, c.locations.slice(0, 2).join(', ')].filter(Boolean).join(' · ') || 'Industry not listed'}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 divide-x divide-border rounded-lg border border-border bg-muted/50 py-2.5">
        <Metric value={c.professionals} label="Open to refer" />
        <Metric value={c.verified} label="Verified" />
        <Metric value={c.referralsCompleted} label="Referrals done" />
      </div>

      {c.roles.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Roles they can refer for</p>
          <ul className="flex flex-wrap gap-1.5">
            {c.roles.slice(0, 3).map((r) => (
              <li key={r} className="max-w-full truncate rounded-md border border-border bg-muted/50 px-2 py-0.5 text-[11px] text-foreground/80">{r}</li>
            ))}
            {c.roles.length > 3 && <li className="px-1 py-0.5 font-mono text-[11px] text-muted-foreground">+{c.roles.length - 3}</li>}
          </ul>
        </div>
      )}

      <div className="flex-1" />
      <div className="mt-5 flex items-center justify-between border-t border-border pt-3.5 text-xs">
        {c.locations.length > 2
          ? <span className="inline-flex items-center gap-1 text-muted-foreground"><MapPin className="size-3" aria-hidden /><span className="font-mono">{c.locations.length}</span> locations</span>
          : <span />}
        <span className="inline-flex items-center gap-1 font-semibold text-primary">
          View professionals <ChevronRight className="size-3.5 transition-transform duration-fast group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </article>
  )
}

export default function Companies() {
  const { visibleProfessionals, loading, role } = useApp()
  const prefix = ROLE_ROUTE[role === 'admin' ? 'individual' : role]
  const { filters: f, setFilters, resetFilters } = useUrlFilters(DEFAULTS)
  const directory = useMemo(() => buildCompanyDirectory(visibleProfessionals), [visibleProfessionals])
  const results = useMemo(() => filterCompanies(directory, { q: f.q, verifiedOnly: f.verified }), [directory, f.q, f.verified])
  const { visible, more, showMore, remaining } = useProgressive(results, 24, JSON.stringify(f))

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        inBar
        title="Companies"
        description={loading ? 'Companies where professionals on DirectRefer can refer you.' : `${directory.length} compan${directory.length === 1 ? 'y has' : 'ies have'} professionals open to referrals.`}
      />

      <FilterBar
        search={f.q}
        onSearch={(q) => setFilters({ q })}
        placeholder="Search company, industry, role or city"
        chips={[{ key: 'verified', label: 'Has verified professionals', active: f.verified, onToggle: () => setFilters({ verified: !f.verified }) }]}
        count={loading ? undefined : results.length}
        noun={['company', 'companies']}
        onClear={resetFilters}
      />

      <div className="mt-4">
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading companies">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="surface space-y-4 rounded-xl p-5">
                <div className="flex items-center gap-3"><Skeleton className="size-10 rounded-lg" /><div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-1/2" /><Skeleton className="h-3 w-1/3" /></div></div>
                <Skeleton className="h-12 rounded-lg" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            ))}
          </div>
        ) : results.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={directory.length === 0 ? 'No companies yet' : 'No companies match'}
            description={directory.length === 0 ? 'Companies appear here once professionals open their profiles to referrals.' : 'Try a different name, or clear the filters.'}
            action={directory.length === 0
              ? <Button asChild variant="secondary" size="sm"><Link to={`${prefix}/professionals`}>Get a referral</Link></Button>
              : <Button variant="secondary" size="sm" onClick={resetFilters}>Clear filters</Button>}
          />
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visible.map((c) => <CompanyCard key={c.name} c={c} prefix={prefix} />)}
            </div>
            <LoadMore more={more} onMore={showMore} remaining={remaining} />
          </>
        )}
      </div>
    </div>
  )
}
