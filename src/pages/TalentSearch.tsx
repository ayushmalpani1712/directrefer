import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Bookmark, BookmarkCheck, MapPin, MessageSquare, Search, Target, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button, EmptyState, FilterBar, NativeSelect, PageHeader, Skeleton, Surface } from '@/components/ds'
import { GAvatar } from '@/components/ui-kit'
import { LoadMore, useProgressive } from '@/components/search/ProgressiveList'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { getMessagesPath, profileUrl } from '@/data/constants'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import { searchTalent, TALENT_SORTS } from '@/lib/talentSearch'
import { findMatchesForProfessional, type MatchResult } from '@/lib/v2/matching'
import { cn } from '@/lib/utils'

const DEFAULTS = { q: '', source: 'all', min: '0', sort: 'match' }
const MINS = ['0', '20', '40', '60']

export default function TalentSearch() {
  const { candidates, savedCandidates, toggleCandidate, startConversation, role, refreshCandidates, student, professionals, loading } = useApp()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { filters: f, setFilters, resetFilters, activeCount } = useUrlFilters(DEFAULTS)
  const [matches, setMatches] = useState<MatchResult[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const isPro = role === 'professional'

  useEffect(() => { refreshCandidates() }, [refreshCandidates])

  useEffect(() => {
    if (!isPro || !user?.id) return
    let cancelled = false
    findMatchesForProfessional(user.id, 50)
      .then((r) => { if (!cancelled) setMatches(r) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [isPro, user?.id])

  const matchById = useMemo(() => new Map(matches.map((m) => [m.candidate_id, m])), [matches])
  const mySkills = useMemo(() => {
    const list = isPro ? professionals.find((p) => p.id === user?.id)?.skills ?? [] : student?.skills ?? []
    return new Set(list.map((s) => s.toLowerCase()))
  }, [isPro, professionals, user?.id, student?.skills])

  const scored = useMemo(() => candidates.map((c) => ({
    ...c,
    matchScore: matchById.get(c.id)?.match_score ?? 0,
    matchReasons: matchById.get(c.id)?.match_reasons ?? [],
  })), [candidates, matchById])
  const results = useMemo(() => searchTalent(scored, f, role), [scored, f, role])
  const { visible, more, showMore, remaining } = useProgressive(results, 24, JSON.stringify(f))
  const sources = isPro ? ['Referral', 'Open to work'] : ['Referral', 'Open to work', 'Open for referrals']

  const contact = async (id: string, name: string) => {
    setBusy(id)
    try {
      const convId = await startConversation(id)
      if (!convId) return
      if (isPro) {
        const text = `Hi ${name.split(' ')[0] || 'there'}, I saw your profile on DirectRefer and I'd be glad to refer you at my company. Send me a referral request with the role you want and I'll take it from there.`
        navigate(`${getMessagesPath(role)}?conversation=${convId}&draft=${encodeURIComponent(text)}`)
      } else {
        navigate(`${getMessagesPath(role)}?conversation=${convId}`)
      }
    } finally {
      setBusy(null)
    }
  }

  const chips = [
    ...sources.map((s) => ({ key: `src:${s}`, label: s, active: f.source === s, onToggle: () => setFilters({ source: f.source === s ? 'all' : s }) })),
    ...(matches.length > 0 ? MINS.slice(1).map((m) => ({ key: `min:${m}`, label: `${m}%+ match`, active: f.min === m, onToggle: () => setFilters({ min: f.min === m ? '0' : m }) })) : []),
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={isPro ? 'Find people to refer' : 'Find talent'}
        description={isPro ? 'Job seekers open to work, ranked by how well they match your skills.' : 'Candidates open to work and people referred by professionals.'}
      />

      <FilterBar
        search={f.q}
        onSearch={(q) => setFilters({ q })}
        placeholder="Search by name, role, skill or location"
        chips={chips}
        count={loading ? undefined : results.length}
        noun={['candidate', 'candidates']}
        onClear={resetFilters}
        trailing={
          <>
            <label className="sr-only" htmlFor="talent-sort">Sort by</label>
            <NativeSelect id="talent-sort" value={f.sort} onChange={(e) => setFilters({ sort: e.target.value })} className="w-auto min-w-[10rem]">
              {TALENT_SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </NativeSelect>
          </>
        }
      />

      {loading ? (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(280px,1fr))]" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="surface space-y-3 p-5"><div className="flex gap-3"><Skeleton className="size-11 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-2/3" /></div></div><Skeleton className="h-3 w-1/3" /><Skeleton className="h-9" /></div>
          ))}
        </div>
      ) : results.length === 0 ? (
        <Surface>
          <EmptyState
            icon={Search}
            title={candidates.length === 0 ? 'No candidates yet' : 'No one matches these filters'}
            description={candidates.length === 0 ? 'Job seekers who are open to work will show up here.' : 'Try fewer filters or a broader search.'}
            action={activeCount > 0 ? <Button variant="secondary" size="sm" onClick={resetFilters}><X className="size-3.5" aria-hidden /> Clear filters</Button> : undefined}
          />
        </Surface>
      ) : (
        <>
          <ul className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(280px,1fr))]">
            {visible.map((c) => {
              const saved = savedCandidates.includes(c.id)
              const self = c.id === user?.id
              return (
                <li key={c.id}>
                  <article className="surface surface-interactive relative flex h-full flex-col p-5">
                    <div className="flex items-start gap-3">
                      <GAvatar name={c.name} userId={c.id} className="size-11 text-sm" />
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-semibold">
                          <Link to={profileUrl(c.profileRole || 'job-seeker', c.id, c.slug)} className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none">{c.name}</Link>
                        </h3>
                        <p className="truncate text-sm text-muted-foreground">{[c.role, c.exp ? `${c.exp} yrs` : ''].filter(Boolean).join(' · ')}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => { toggleCandidate(c.id); toast(saved ? 'Removed from saved' : 'Saved', { duration: 1500 }) }}
                        aria-pressed={saved}
                        aria-label={saved ? `Remove ${c.name} from saved` : `Save ${c.name}`}
                        className="focus-ring relative z-10 -m-1 flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-[hsl(var(--surface-hover))] hover:text-foreground"
                      >
                        {saved ? <BookmarkCheck className="size-4 text-primary" /> : <Bookmark className="size-4" />}
                      </button>
                    </div>

                    <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                      {c.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3" aria-hidden />{c.location}</span>}
                      <span className={cn('rounded-full px-2 py-0.5', c.source === 'Referral' ? 'bg-primary/10 text-primary' : 'bg-muted')}>{c.source}</span>
                      {c.matchScore > 0 && (
                        <span className={cn('inline-flex items-center gap-1 font-medium', c.matchScore >= 70 ? 'text-success' : c.matchScore >= 40 ? 'text-warning' : '')}>
                          <Target className="size-3" aria-hidden />{c.matchScore}% match
                        </span>
                      )}
                    </p>

                    {c.matchReasons.length > 0 && (
                      <p className="mt-2 text-xs text-muted-foreground">{c.matchReasons.slice(0, 2).join(' · ')}</p>
                    )}

                    {c.skills.length > 0 && (
                      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Skills">
                        {c.skills.slice(0, 6).map((s) => (
                          <li key={s} className={cn('rounded-md px-2 py-0.5 text-xs', mySkills.has(s.toLowerCase()) ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')}>{s}</li>
                        ))}
                        {c.skills.length > 6 && <li className="px-1 py-0.5 text-xs text-muted-foreground">+{c.skills.length - 6}</li>}
                      </ul>
                    )}

                    <div className="flex-1" />
                    {!self && (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="relative z-10 mt-4"
                        loading={busy === c.id}
                        onClick={() => contact(c.id, c.name)}
                      >
                        <MessageSquare className="size-3.5" aria-hidden /> {isPro ? 'Offer a referral' : 'Message'}
                      </Button>
                    )}
                  </article>
                </li>
              )
            })}
          </ul>
          <LoadMore more={more} onMore={showMore} remaining={remaining} />
        </>
      )}
    </div>
  )
}
