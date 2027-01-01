import { isProfessionalVerified } from '@/lib/professionalRules'
import { useEffect, useMemo, useState } from 'react'
import { safeHref } from '@/lib/safeHref'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import { Link, useNavigate } from 'react-router'
import {
  ArrowRight, BadgeCheck, Briefcase, Building2, CheckCircle2, Clock, ExternalLink, GraduationCap, MapPin, Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button, EmptyState, Skeleton, StatusBadge, Surface } from '@/components/ds'
import { PublicFrame } from '@/components/public/PublicFrame'
import { PageIntro } from '@/components/public/parts'
import { Chip, CompanyChip } from '@/components/ui-kit'
import { LoadMore, useProgressive } from '@/components/search/ProgressiveList'
import { MatchScore } from '@/components/MatchScore'
import { ReferralProgress } from '@/components/ReferralProgress'
import { supabase } from '@/lib/supabase'
import { applicationUrlSupported } from '@/lib/db'
import { PROFESSIONAL_PUBLIC_VIEW, PUBLIC_JOBS_VIEW } from '@/lib/publicColumns'
import { SocialShareButtons } from '@/components/SocialShareButtons'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { initialData } from '@/lib/initialData'
import { cn } from '@/lib/utils'
import { findMatchesForJobSeeker, storeMatches } from '@/lib/v2/matching'

const RJ_DEFAULTS = { q: '', type: 'all' }
const MIN_SHOWN_COUNT = 10

interface JobRow {
  id: string
  title: string
  department: string | null
  location: string | null
  type: string | null
  salary_range: string | null
  description: string | null
  skills?: string[] | null
  posted_at: string
  status: string
  recruiter_id: string | null
  application_url?: string | null
}

interface ReferrerRow {
  user_id: string
  full_name: string
  slug: string | null
  company_name: string | null
  job_title: string | null
  skills: string[] | null
  college?: string | null
  verified: boolean
  open_for_referrals: boolean
}

function normalizeCompany(s: string | null | undefined): string {
  return (s ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/gi, '')
}

function normalizeText(s: string | null | undefined): string {
  return (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function parseSkills(description: string | null, stored: string[] | null | undefined): string[] {
  if (stored && stored.length > 0) return stored.slice(0, 12)
  const lower = (description ?? '').toLowerCase()
  const known = [
    'react', 'node', 'typescript', 'javascript', 'python', 'java', 'go', 'rust',
    'aws', 'gcp', 'azure', 'docker', 'kubernetes', 'sql', 'postgres', 'mongodb',
    'graphql', 'rest', 'ci/cd', 'terraform', 'machine learning', 'data', 'excel',
    'communication', 'leadership', 'product', 'design', 'figma', 'sales', 'marketing',
    'mobile', 'ios', 'android', 'flutter', 'swift', 'kotlin', 'c#', 'c++',
  ]
  return known.filter((s) => lower.includes(s)).map((s) => s.toUpperCase()).slice(0, 12)
}

function extractExperience(description: string | null): string | null {
  const lower = (description ?? '').toLowerCase()
  const match = lower.match(/(\d+)\+?\s*(?:years|yrs)?\s*(?:of)?\s*experience/)
  if (match) return `${match[1]}+ years`
  if (lower.includes('fresher') || lower.includes('entry level') || lower.includes('entry-level')) return 'Entry level'
  if (lower.includes('senior')) return 'Senior'
  return null
}

function AffinityBadges({ job, referrer, student }: {
  job: JobRow
  referrer: ReferrerRow | undefined
  student: ReturnType<typeof useApp>['student']
}) {
  const badges: { label: string; tone: string; icon: typeof GraduationCap }[] = []

  const studentSchools = (student?.education ?? []).map((e) => normalizeText(e.school))
  const studentOrgs = (student?.experience ?? []).map((e) => normalizeText(e.org))

  if (referrer?.college && studentSchools.length > 0) {
    const refCollege = normalizeText(referrer.college)
    if (studentSchools.some((s) => s.includes(refCollege) || refCollege.includes(s))) {
      badges.push({ label: `Same college as ${referrer.full_name.split(' ')[0] || 'professional'}`, tone: 'border-v3-line text-v3-ink-2', icon: GraduationCap })
    }
  }

  const jobCompany = normalizeText(job.department)
  if (jobCompany && studentOrgs.some((o) => o.includes(jobCompany) || jobCompany.includes(o))) {
    badges.push({ label: `Ex-colleague at ${job.department}`, tone: 'border-primary/30 bg-primary/10 text-primary', icon: Building2 })
  }

  if (badges.length === 0) return null
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {badges.map((b) => (
        <Badge key={b.label} variant="outline" className={cn('font-medium', b.tone)}>
          <b.icon className="mr-1 h-3 w-3" /> {b.label}
        </Badge>
      ))}
    </div>
  )
}

function MatchExplanation({ job, skillsList, studentSkills }: {
  job: JobRow
  skillsList: string[]
  studentSkills: string[]
}) {
  const overlap = skillsList.filter((sk) => studentSkills.includes(sk.toLowerCase()))
  const reasons: string[] = []
  const exp = extractExperience(job.description)
  if (exp) reasons.push(`Asks for ${exp} experience`)
  if (overlap.length > 0) reasons.push(`You have ${overlap.length} of the listed skills: ${overlap.join(', ')}`)
  if (reasons.length === 0) return null

  return (
    <div className="mt-3 rounded-md bg-v3-grey p-4 text-sm text-v3-mute">
      <div className="flex items-center gap-1.5 font-medium text-foreground">
        Why this fits
      </div>
      <ul className="mt-2 space-y-1.5">
        {reasons.map((reason) => (
          <li key={reason} className="flex items-start gap-1.5">
            <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-success" aria-hidden /> {reason}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function ReferralJobs() {
  const { student, requests, role } = useApp()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [jobs, setJobs] = useState<JobRow[]>([])
  const [referrers, setReferrers] = useState<ReferrerRow[]>([])
  const [loading, setLoading] = useState(() => !initialData()?.jobsLoaded)
  const { filters: f, setFilters, resetFilters, activeCount } = useUrlFilters(RJ_DEFAULTS)
  const q = f.q
  const setQ = (v: string) => setFilters({ q: v })
  const typeFilter = f.type.toLowerCase()
  const setTypeFilter = (t: string) => setFilters({ type: t })
  const [matchingJobId, setMatchingJobId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const applyOk = await applicationUrlSupported()
        if (cancelled) return

        const [jobsRes, refsRes] = await Promise.all([
          supabase
            .from(user ? 'jobs' : PUBLIC_JOBS_VIEW)
            .select(`id, title, department, location, type, salary_range, description, posted_at, status, recruiter_id${applyOk ? ', application_url' : ''}`)
            .eq('status', 'active')
            .order('posted_at', { ascending: false })
            .limit(100),
          supabase
            .from(PROFESSIONAL_PUBLIC_VIEW)
            .select('user_id, job_title, company_name, skills, open_for_referrals, college'),
        ])

        if (cancelled) return
        const jobRows = (jobsRes.data ?? []) as unknown as JobRow[]
        const proRows = (refsRes.data ?? []) as unknown as Array<{ user_id: string; job_title: string | null; company_name: string | null; skills: string[] | null; open_for_referrals: boolean; college?: string | null }>

        // Only surface professional users who are real, verified, and open to referrals
        const proIds = [...new Set(proRows.map((p) => p.user_id))]
        const { data: userRows } = await supabase
          .from('public_profiles')
          .select('id, full_name, slug, verified, professional_verified, work_email_verified')
          .in('id', proIds)

        const userMap = new Map<string, { full_name: string | null; slug: string | null; verified: boolean }>()
        for (const u of (userRows ?? []) as unknown as Array<{ id: string; full_name: string | null; slug: string | null; verified: boolean; professional_verified: boolean; work_email_verified: boolean }>) {
          userMap.set(u.id, {
            full_name: u.full_name,
            slug: u.slug,
            verified: isProfessionalVerified(u),
          })
        }

        const enriched: ReferrerRow[] = proRows
          .filter((p) => userMap.get(p.user_id)?.verified)
          .map((p) => {
            const u = userMap.get(p.user_id)!
            return {
              user_id: p.user_id,
              full_name: u.full_name ?? '',
              slug: u.slug,
              company_name: p.company_name,
              job_title: p.job_title,
              skills: p.skills,
              college: p.college ?? undefined,
              verified: true,
              open_for_referrals: p.open_for_referrals,
            }
          })

        if (cancelled) return
        setJobs(jobRows)
        setReferrers(enriched)
      } catch (err) {
        if (cancelled) return
        setJobs([])
        setReferrers([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  const studentSkills = useMemo(
    () => (student?.skills ?? []).map((s) => s.trim().toLowerCase()),
    [student?.skills],
  )

  const enrichedJobs = useMemo(
    () => jobs
      .filter((j) => (j.title?.length ?? 0) > 0 && (j.department?.length ?? 0) > 0)
      .map((job) => {
        const matches = referrers.filter(
          (r) => r.company_name && normalizeCompany(r.company_name) === normalizeCompany(job.department),
        )
        const available = matches.filter((r) => r.open_for_referrals)
        // Calculate real match score based on skill overlap
        const jobSkills = parseSkills(job.description, job.skills).map(s => s.toLowerCase())
        const matchingSkills = jobSkills.filter(s => studentSkills.includes(s))
        const skillScore = jobSkills.length > 0 ? Math.round((matchingSkills.length / jobSkills.length) * 60) : 0
        const referrerScore = available.length > 0 ? 25 : 0
        const matchScore = Math.min(95, skillScore + referrerScore + (job.type === student?.preferredRoles?.[0] ? 15 : 0))
        return {
          ...job,
          company: job.department,
          skillsList: parseSkills(job.description, job.skills),
          referrers: available,
          referrerCount: matches.length,
          hasReferrer: available.length > 0,
          matchScore,
          matchingSkills,
        }
      }),
    [jobs, referrers, studentSkills, student?.preferredRoles],
  )

  const types = useMemo(() => [...new Set(enrichedJobs.map((j) => j.type).filter(Boolean))] as string[], [enrichedJobs])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return enrichedJobs.filter((job) => {
      if (typeFilter !== 'all' && (job.type ?? '').toLowerCase() !== typeFilter) return false
      if (!term) return true
      const haystack = [job.title, job.department, job.location, ...job.skillsList].join(' ').toLowerCase()
      return haystack.includes(term)
    })
  }, [enrichedJobs, q, typeFilter])

  const handleFindMatches = async (jobId: string) => {
    if (!user) { navigate('/login'); return }
    setMatchingJobId(jobId)
    try {
      const matches = await findMatchesForJobSeeker(user.id, jobId, 10)
      if (matches.length > 0) {
        await storeMatches(matches)
        toast.success(`Found and stored ${matches.length} match${matches.length !== 1 ? 'es' : ''}`)
      } else {
        toast.info('No matches found for this job')
      }
    } catch {
      toast.error('Failed to find matches')
    } finally {
      setMatchingJobId(null)
    }
  }

  const chips = types.map((t) => ({
    key: t,
    label: t,
    active: typeFilter === t.toLowerCase(),
    onToggle: () => setTypeFilter(typeFilter === t.toLowerCase() ? 'all' : t),
  }))
  const openProfessionals = referrers.filter((r) => r.open_for_referrals).length
  const withProfessional = filtered.filter((j) => j.hasReferrer).length
  const { visible, more, showMore, remaining } = useProgressive(filtered, 20, JSON.stringify(f))

  return (
    <PublicFrame>
      <PageIntro title="Referral jobs" className="!pb-10 sm:!pb-12">Open roles posted by recruiters, marked when a verified professional can refer you.</PageIntro>
      <div className="in grid items-start gap-x-14 gap-y-8 pb-28 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-24" aria-label="Filters">
        <label htmlFor="rj-q" className="mb-2 block text-[15px] font-medium">Search</label>
        <input id="rj-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Role, company or skill" className="h-11 w-full rounded-md border border-v3-field bg-v3-canvas px-3 text-base placeholder:text-v3-mute focus:border-v3-brand focus:outline focus:outline-1 focus:outline-v3-brand" />
        {chips.length > 1 && (
          <fieldset className="mt-6">
            <legend className="mb-2 text-[15px] font-medium">Type</legend>
            <div className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
              {chips.map((c) => (
                <label key={c.key} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px] text-v3-ink-2 lg:min-h-9">
                  <input type="checkbox" checked={c.active} onChange={c.onToggle} className="size-[18px] accent-[var(--v3-brand)]" />{c.label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {!loading && <p className="mt-5 text-[15px] text-v3-mute" aria-live="polite">{filtered.length === 1 ? '1 role' : `${filtered.length} roles`}{filtered.length > 0 ? `, ${withProfessional} with a professional` : ''}</p>}
        {activeCount > 0 && <button type="button" className="btn btn--line btn--s mt-3" onClick={resetFilters}>Clear filters</button>}
      </aside>
      <div className="min-w-0">
      {loading ? (
        <div className="grid gap-4" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-48 rounded-card" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={activeCount > 0 ? 'No roles match these filters' : 'No open roles right now'}
          description={activeCount > 0 ? 'Try fewer filters or a broader search.' : `You do not need an open role to ask for a referral. ${openProfessionals >= MIN_SHOWN_COUNT ? `${openProfessionals} verified professionals are open to referrals now.` : 'Choose a company, or find a professional who is open to referrals.'}`}
          action={activeCount > 0 ? <Button variant="secondary" size="sm" onClick={resetFilters}>Clear filters</Button> : (
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" asChild><Link to={user ? '/dashboard' : '/login?mode=signup'}>Find a professional</Link></Button>
              <Button variant="secondary" size="sm" asChild><Link to="/referral">Browse companies</Link></Button>
            </div>
          )}
        />
      ) : (
        <>
          <ul className="grid gap-4">
            {visible.map((job) => {
              const topReferrer = job.hasReferrer ? job.referrers[0] : undefined
              const myRequest = user
                ? requests.find((r) => r.requesterId === user.id && r.professionalId === topReferrer?.user_id && normalizeText(r.role) === normalizeText(job.title))
                : undefined
              const requestHref = topReferrer ? `/app/request-referral/${topReferrer.user_id}?role=${encodeURIComponent(job.title)}` : null
              return (
                <li key={job.id}>
                  <Surface className="flex h-full flex-col">
                    <div className="flex items-start gap-3">
                      <CompanyChip name={job.company ?? ''} />
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate font-semibold leading-tight">{job.title}</h2>
                        <p className="mt-0.5 truncate text-sm text-muted-foreground">{job.company}</p>
                      </div>
                      {job.hasReferrer && job.matchScore > 0 && <MatchScore score={job.matchScore} />}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                      {job.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden /> {job.location}</span>}
                      {job.type && <span className="inline-flex items-center gap-1"><Briefcase className="h-3 w-3" aria-hidden /> {job.type}</span>}
                      {job.salary_range && <span className="font-medium text-foreground">{job.salary_range}</span>}
                      <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden /> Posted {Math.max(0, Math.floor((Date.now() - new Date(job.posted_at).getTime()) / 86_400_000))}d ago</span>
                    </div>

                    <p className={cn('mt-3 inline-flex items-center gap-1.5 text-sm font-medium', job.hasReferrer ? 'text-success' : 'text-muted-foreground')}>
                      {job.hasReferrer ? <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> : null}
                      {job.hasReferrer
                        ? `${job.referrers.length} verified professional${job.referrers.length === 1 ? '' : 's'} can refer you`
                        : 'No professional here yet'}
                    </p>

                    {job.skillsList.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {job.skillsList.map((sk) => {
                          const isMatching = studentSkills.includes(sk.toLowerCase())
                          return (
                            <Chip key={sk} tone={isMatching ? 'primary' : 'default'}>
                              {isMatching && <CheckCircle2 className="mr-1 h-2.5 w-2.5" aria-hidden />}
                              {sk}
                              {isMatching && <span className="sr-only"> (you have this skill)</span>}
                            </Chip>
                          )
                        })}
                      </div>
                    )}

                    <AffinityBadges job={job} referrer={topReferrer} student={student} />

                    <MatchExplanation job={job} skillsList={job.skillsList} studentSkills={studentSkills} />

                    {myRequest && (
                      <>
                        <div className="mt-3 flex items-center gap-2 text-sm">
                          <span className="text-muted-foreground">Your request:</span>
                          <StatusBadge status={myRequest.status} size="sm" />
                        </div>
                        <ReferralProgress stage={myRequest.pipelineStage} />
                      </>
                    )}

                    <div className="mt-4 flex flex-1 flex-wrap items-end gap-2">
                      {myRequest ? (
                        <Button size="sm" variant="secondary" asChild>
                          <Link to="/app/referrals">Track your request <ArrowRight className="ml-1 h-3.5 w-3.5" aria-hidden /></Link>
                        </Button>
                      ) : requestHref && (!user || role === 'individual') ? (
                        <Button size="sm" asChild>
                          <Link to={user ? requestHref : "/login"}>
                            <Users className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Request referral
                          </Link>
                        </Button>
                      ) : null}
                      {topReferrer?.user_id && (
                        <Button size="sm" variant="ghost" asChild>
                          <Link to={`/professionals/${topReferrer.user_id}`}>View professional</Link>
                        </Button>
                      )}
                      {safeHref(job.application_url) && (
                        <Button size="sm" variant="ghost" asChild>
                          <a href={safeHref(job.application_url)} target="_blank" rel="noopener noreferrer">
                            Apply on company site <ExternalLink className="ml-1 h-3.5 w-3.5" aria-hidden /><span className="sr-only"> (opens in a new tab)</span>
                          </a>
                        </Button>
                      )}
                      {user && (
                        <Button size="sm" variant="ghost" loading={matchingJobId === job.id} onClick={() => handleFindMatches(job.id)}>
                          Find matches
                        </Button>
                      )}
                    </div>
                    <div className="mt-3 border-t border-[var(--surface-border)] pt-3">
                      <SocialShareButtons
                        title={`${job.title} at ${job.company} — get referred on DirectRefer`}
                        url="https://www.directrefer.in/referral-jobs"
                        size="sm"
                      />
                    </div>
                  </Surface>
                </li>
              )
            })}
          </ul>
          <LoadMore more={more} remaining={remaining} onMore={showMore} />
        </>
      )}
      </div>
      </div>
    </PublicFrame>
  )
}
