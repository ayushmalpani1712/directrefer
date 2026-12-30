import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Bookmark, BookmarkCheck, MessageSquare, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button, EmptyState, LIST_CARD, LIST_STACK, NativeSelect, Surface } from '@/components/ds'
import { GAvatar } from '@/components/ui-kit'
import { StartReferring } from '@/components/StartReferring'
import { skillFit } from '@/lib/honesty'
import { FindMode } from '@/components/v3/FindMode'
import { Deck, ViewToggle } from '@/components/v3/Deck'
import { CandidateCard, candidateLine, candidateTrust } from '@/components/v3/PersonCard'
import { DrawerFact, PersonDrawer } from '@/components/v3/PersonDrawer'
import { SafetyMenu } from '@/components/SafetyMenu'
import { type FindView, readFindView, saveFindView } from '@/lib/deck'
import { isFresher } from '@/lib/fresher'
import { fetchResumePaths } from '@/lib/resumePaths'
import { LoadMore, useProgressive } from '@/components/search/ProgressiveList'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { useCapabilities } from '@/hooks/useCapabilities'
import { profileUrl } from '@/data/constants'
import { useMessagesPath } from '@/hooks/useMessagesPath'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import { searchTalent, TALENT_SORTS } from '@/lib/talentSearch'
import { isTestAccount } from '@/lib/testAccounts'
import { findMatchesForProfessional, type MatchResult } from '@/lib/v2/matching'
import { cn } from '@/lib/utils'
import { Chip, PeopleSearchBar, RowSkeletons, SkillTags } from '@/pages/peopleSearchParts'

const DEFAULTS = { q: '', source: 'all', min: '0', sort: 'match' }
const matchesByViewer = new Map<string, MatchResult[]>()

export default function TalentSearch() {
  const { candidates, savedCandidates, toggleCandidate, startConversation, role, refreshCandidates, student, professionals, loading } = useApp()
  const messagesPath = useMessagesPath()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { filters: f, setFilters, resetFilters, activeCount } = useUrlFilters(DEFAULTS)
  const [matches, setMatches] = useState<MatchResult[]>(() => (user?.id ? matchesByViewer.get(user.id) ?? [] : []))
  const [busy, setBusy] = useState<string | null>(null)
  const [view, setView] = useState<FindView>(() => readFindView())
  const [inspectId, setInspectId] = useState<string | null>(null)
  const [resumes, setResumes] = useState<Map<string, string>>(() => new Map())
  const shortlisted = useRef(new Set<string>())
  const chooseView = (next: FindView) => { setView(next); saveFindView(next) }
  const { pathname } = useLocation()
  const isPro = role === 'individual' || pathname.startsWith('/app/')
  const viewerRole = isPro ? 'professional' : role
  const { canViewCandidates } = useCapabilities()
  const locked = !canViewCandidates

  useEffect(() => { if (!locked) refreshCandidates() }, [locked, refreshCandidates])

  useEffect(() => {
    if (!isPro || locked || !user?.id) return
    let cancelled = false
    findMatchesForProfessional(user.id, 50)
      .then((r) => { matchesByViewer.set(user.id, r); if (!cancelled) setMatches(r) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [isPro, locked, user?.id])

  const matchById = useMemo(() => new Map(matches.map((m) => [m.candidate_id, m])), [matches])
  const mySkills = useMemo(() => {
    const list = isPro ? professionals.find((p) => p.id === user?.id)?.skills ?? [] : student?.skills ?? []
    return new Set(list.map((s) => s.toLowerCase()))
  }, [isPro, professionals, user?.id, student?.skills])

  const scored = useMemo(() => candidates.map((c) => ({
    ...c,
    matchScore: matchById.get(c.id)?.match_score ?? 0,
    matchConfidence: matchById.get(c.id)?.confidence,
    matchReasons: matchById.get(c.id)?.match_reasons ?? [],
  })), [candidates, matchById])
  const viewerIsTest = isTestAccount(String(user?.user_metadata?.full_name ?? '')) || isTestAccount(professionals.find((p) => p.id === user?.id)?.name)
  const results = useMemo(() => searchTalent(scored, f, viewerRole, viewerIsTest), [scored, f, viewerRole, viewerIsTest])
  const realCount = useMemo(() => (viewerIsTest ? candidates.length : candidates.filter((c) => !isTestAccount(c.name)).length), [candidates, viewerIsTest])
  const { visible, more, showMore, remaining } = useProgressive(results, 24, JSON.stringify(f))
  const sources = isPro ? ['Referral', 'Open to work'] : ['Referral', 'Open to work', 'Open to referrals']

  const contact = async (id: string, name: string) => {
    setBusy(id)
    try {
      const convId = await startConversation(id)
      if (!convId) return
      if (isPro) {
        const text = `Hi ${name.split(' ')[0] || 'there'}, I saw your profile on DirectRefer and I'd be glad to refer you at my company. Send me a referral request with the role you want and I'll take it from there.`
        navigate(`${messagesPath}?conversation=${convId}&draft=${encodeURIComponent(text)}`)
      } else {
        navigate(`${messagesPath}?conversation=${convId}`)
      }
    } finally {
      setBusy(null)
    }
  }

  const idsKey = useMemo(() => candidates.map((c) => c.id).join(','), [candidates])
  useEffect(() => {
    if (locked || !idsKey) return
    let cancelled = false
    fetchResumePaths(idsKey.split(',')).then((m) => { if (!cancelled) setResumes(m) }).catch(() => {})
    return () => { cancelled = true }
  }, [locked, idsKey])
  const mySkillList = useMemo(() => [...mySkills], [mySkills])
  const inspected = inspectId ? results.find((c) => c.id === inspectId) : undefined
  const shortlist = useCallback((c: { id: string; name: string }) => {
    if (!savedCandidates.includes(c.id)) { shortlisted.current.add(c.id); toggleCandidate(c.id) }
    toast('Shortlisted', { duration: 4000, action: user?.id === c.id ? undefined : { label: isPro ? 'Offer a referral' : 'Message', onClick: () => { void contact(c.id, c.name) } } })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedCandidates, toggleCandidate, user?.id, isPro])
  const undoShortlist = (c: { id: string }) => {
    if (shortlisted.current.delete(c.id) && savedCandidates.includes(c.id)) toggleCandidate(c.id)
  }
  const pitchOf = (c: (typeof results)[number]) => [c.name, candidateLine(c), c.skills.slice(0, 3).join(', '), c.location].filter(Boolean).join(' | ')
  const copyPitch = async (c: (typeof results)[number]) => {
    try { await navigator.clipboard.writeText(pitchOf(c)); toast('Copied', { duration: 1500 }) } catch { toast.error('Could not copy. Select the text and copy it by hand.') }
  }

  const chips = [
    ...sources.map((s) => ({ key: `src:${s}`, label: s, active: f.source === s, onToggle: () => setFilters({ source: f.source === s ? 'all' : s }) })),
  ]

  if (locked) {
    return (
      <div className="space-y-5">
        <header className="min-w-0">
          <h1 className="font-display text-[25px] font-semibold leading-tight tracking-tight [.mobile-shell_&]:sr-only">Give a referral</h1>
          <p className="mt-1 text-sm text-muted-foreground [.mobile-shell_&]:mt-0">Refer people for roles at your company, on your own terms.</p>
        </header>
        <StartReferring />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {isPro && <FindMode mode="give" />}
      <header className="min-w-0">
        <h1 className={cn('font-display text-[25px] font-semibold leading-tight tracking-tight', isPro && '[.mobile-shell_&]:sr-only')}>{isPro ? 'Give a referral' : 'Find talent'}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{isPro ? 'People open to opportunities, ranked by how well they match your skills.' : 'Candidates open to work and people referred by professionals.'}</p>
      </header>

      <div className="min-w-0">
        <PeopleSearchBar
          search={f.q}
          onSearch={(q) => setFilters({ q })}
          placeholder="Search by name, role, skill or location"
          count={loading ? undefined : results.length}
          noun={['candidate', 'candidates']}
          anyActive={f.q.trim().length > 0 || chips.some((c) => c.active)}
          onClear={resetFilters}
          sort={
            <>
              <label className="sr-only" htmlFor="talent-sort">Sort by</label>
              <NativeSelect id="talent-sort" value={f.sort} onChange={(e) => setFilters({ sort: e.target.value })} className="h-[46px] w-[8.25rem] min-w-0 shrink-0 sm:w-auto rounded-md font-medium sm:min-w-[10rem]">
                {TALENT_SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </NativeSelect>
            </>
          }
        >
          {chips.map((c) => (
            <Chip key={c.key} active={c.active} aria-pressed={c.active} onClick={c.onToggle}>{c.label}</Chip>
          ))}
        </PeopleSearchBar>

        <div className="mt-2 space-y-4">
          {loading ? (
            <RowSkeletons />
          ) : results.length === 0 ? (
            <Surface>
              <EmptyState
                icon={Search}
                title={realCount === 0 ? 'No candidates yet' : 'No one matches these filters'}
                description={realCount === 0 ? 'People who are open to opportunities will show up here.' : 'Try fewer filters or a broader search.'}
                action={activeCount > 0 ? <Button variant="secondary" size="sm" onClick={resetFilters}><X className="size-3.5" aria-hidden /> Clear filters</Button> : undefined}
              />
            </Surface>
          ) : view === 'cards' ? (
            <div className="v3 bg-transparent">
              <div className="flex justify-end"><ViewToggle view={view} onChange={chooseView} className="w-full sm:w-48" /></div>
              <Deck
                key={JSON.stringify(f)}
                items={results}
                nameOf={(c) => c.name}
                render={(c) => <CandidateCard c={c} mySkills={mySkillList} hasResume={resumes.has(c.id)} />}
                rightLabel={() => (isPro ? 'Shortlist & refer' : 'Shortlist')}
                onShortlist={shortlist}
                onUndo={(c, action) => { if (action === 'shortlist') undoShortlist(c) }}
                onInspect={(c) => setInspectId(c.id)}
                onList={() => chooseView('list')}
                paused={Boolean(inspectId)}
              />
            </div>
          ) : (
            <>
              <div className="v3 flex justify-end bg-transparent"><ViewToggle view={view} onChange={chooseView} className="w-full sm:w-48" /></div>
              <ul className={LIST_STACK}>
                {visible.map((c) => {
                  const saved = savedCandidates.includes(c.id)
                  const self = c.id === user?.id
                  const sub = [c.role === 'Open to opportunities' ? '' : c.role, c.exp ? `${c.exp} yrs` : ''].filter(Boolean).join(' · ')
                  return (
                    <li key={c.id} className={LIST_CARD}>
                      <article className="relative flex flex-wrap items-center gap-x-3.5 gap-y-3 px-4 py-4 transition-colors duration-150 hover:bg-[hsl(var(--surface-hover))] lg:flex-nowrap lg:gap-x-4">
                        <GAvatar name={c.name} userId={c.id} className="size-10 self-start text-xs lg:self-center" />
                        <div className="min-w-0 flex-1">
                          <h3 className="line-clamp-2 break-words text-[14.5px] font-semibold leading-snug tracking-tight lg:line-clamp-1">
                            <Link to={profileUrl(c.profileRole || 'job-seeker', c.id, c.slug)} className="tap-target after:absolute after:inset-0 focus-visible:underline focus-visible:outline-none">{c.name}</Link>
                          </h3>
                          {sub && <p className="mt-0.5 line-clamp-2 break-words text-[13px] text-muted-foreground lg:line-clamp-1">{sub}</p>}
                          <p className="mt-1 flex min-w-0 items-center gap-2 text-xs text-muted-foreground empty:hidden">
                            {c.location && <span className="truncate">{c.location}</span>}
                            {f.source === 'all' && <span className={cn('inline-flex h-[21px] shrink-0 items-center rounded-md border px-2 text-[11px]', c.source === 'Referral' ? 'border-primary/40 text-primary' : 'border-[hsl(var(--surface-border))]')}>{c.source}</span>}
                          </p>
                          {c.matchReasons.length > 0 && (
                            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground lg:line-clamp-1">{c.matchReasons.slice(0, 2).join(' · ')}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => { toggleCandidate(c.id); toast(saved ? 'Removed from saved' : 'Saved', { duration: 1500 }) }}
                          aria-pressed={saved}
                          aria-label={saved ? `Remove ${c.name} from saved` : `Save ${c.name}`}
                          className="focus-ring relative z-10 -my-1 -mr-2 flex size-10 shrink-0 items-center justify-center self-start rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-[hsl(var(--surface-hover))] hover:text-foreground lg:order-2 lg:my-0 lg:mr-0 lg:self-center"
                        >
                          {saved ? <BookmarkCheck className="size-4 text-primary" /> : <Bookmark className="size-4" />}
                        </button>
                        <SkillTags skills={c.skills} max={3} oneRow highlight={mySkills} className="basis-full lg:order-1 lg:w-[220px] lg:shrink-0 lg:basis-auto" />
                        {(matches.length > 0 || !self) && (
                          <div className="flex basis-full items-center gap-3 lg:order-3 lg:basis-auto lg:justify-end">
                            {(c.matchScore > 0 || matches.length > 0) && (
                              <div className={cn('min-w-0 shrink-0 items-center', c.matchScore > 0 ? 'flex' : 'hidden lg:flex', matches.length > 0 && 'lg:w-[108px] lg:justify-end')}>
                                {skillFit(c.skills, [...mySkills]) && <span className="font-mono text-[11px] tabular-nums text-muted-foreground" data-skill-fit>{skillFit(c.skills, [...mySkills])}</span>}
                              </div>
                            )}
                            {!self && (
                              <Button
                                variant="secondary"
                                size="sm"
                                className="relative z-10 h-10 min-w-0 flex-1 px-3.5 lg:h-8 lg:w-[132px] lg:flex-none lg:px-3"
                                loading={busy === c.id}
                                onClick={() => contact(c.id, c.name)}
                              >
                                <MessageSquare className="size-3.5" aria-hidden /> {isPro ? 'Offer a referral' : 'Message'}
                              </Button>
                            )}
                          </div>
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
      </div>
      {inspected && (
        <PersonDrawer
          name={inspected.name}
          sub={candidateLine(inspected) || 'Open to opportunities'}
          resume={resumes.has(inspected.id) ? { url: resumes.get(inspected.id)!, name: `${inspected.name || 'candidate'}_resume.pdf` } : null}
          menu={user?.id === inspected.id ? undefined : <SafetyMenu targetId={inspected.id} targetName={inspected.name} className="text-v3-mute hover:text-v3-ink" />}
          onClose={() => setInspectId(null)}
          summary={
            <dl className="mt-4 grid gap-4" data-candidate={isFresher(inspected.facts) ? 'fresher' : 'experienced'}>
              {inspected.headline && <DrawerFact label="In their words">{inspected.headline}</DrawerFact>}
              {inspected.role && inspected.role !== 'Open to opportunities' && <DrawerFact label="Wants">{inspected.role}</DrawerFact>}
              {inspected.location && <DrawerFact label="Based in">{inspected.location}</DrawerFact>}
              {inspected.skills.length > 0 && <DrawerFact label="Skills">{inspected.skills.slice(0, 12).join(', ')}{skillFit(inspected.skills, mySkillList) ? ` · ${skillFit(inspected.skills, mySkillList)}` : ''}</DrawerFact>}
              {(inspected.facts?.projects?.length ?? 0) > 0 && <DrawerFact label="Top projects">{inspected.facts!.projects!.join(' · ')}</DrawerFact>}
              {candidateTrust(inspected, resumes.has(inspected.id)).length > 0 && <p className="t-meta border-t border-v3-line pt-3" data-trust-strip>{candidateTrust(inspected, resumes.has(inspected.id)).join(' · ')}</p>}
              {!resumes.has(inspected.id) && <p className="t-meta">Their resume shows here once they send you a request.</p>}
              <p><Link to={profileUrl(inspected.profileRole || 'job-seeker', inspected.id, inspected.slug)} className="link link-tap">Open the full profile</Link></p>
            </dl>
          }
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => void copyPitch(inspected)} data-copy-pitch>Copy pitch</button>
              {user?.id !== inspected.id && <button type="button" className="btn-primary flex-1" disabled={busy === inspected.id} onClick={() => { if (!savedCandidates.includes(inspected.id)) toggleCandidate(inspected.id); void contact(inspected.id, inspected.name) }}>{isPro ? 'Shortlist & refer' : 'Message'}</button>}
            </>
          }
        />
      )}
    </div>
  )
}
