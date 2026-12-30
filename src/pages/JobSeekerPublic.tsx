import { profileIntro } from '@/lib/profileIntro'
import { applyHead } from '@/lib/applyHead'
import { fetchSharedJobSeeker, landedShareCode, type SharedJobSeeker } from '@/lib/shareLinks'
import { useBusy } from '@/hooks/useBusy'
import { CertificationList } from '@/components/profile/ProfileLists'
import { useState, useEffect } from 'react'
import { safeHref, profileLink } from '@/lib/safeHref'
import { Link, useParams, useNavigate } from 'react-router'
import { motion } from 'framer-motion'
import {
  Briefcase, Clock, ExternalLink,
  Globe, Github, Lock, MapPin, MessageSquare, Send,
} from 'lucide-react'

import { GAvatar } from '@/components/ui-kit'
import { Button, ExpandableText, SkillChips, BackButton, EmptyState } from '@/components/ds'
import { MetaItem, ProfileBadge, ProfileColumns, ProfileFacts, ProfileHero, ProfilePage, ProfileSection, ProfileSheet, ProfileSkeleton, ProfileTimeline, tidyDescription, yearsLabel } from '@/components/profile/ProfileShell'
import { useApp } from '@/context/AppContext'
import { useCapabilities } from '@/hooks/useCapabilities'
import { useAuth } from '@/context/AuthContext'
import { usePageLoading } from '@/hooks/usePageLoading'
import { supabase } from '@/lib/supabase'
import { GRADIENTS } from '@/data/constants'
import { useMessagesPath } from '@/hooks/useMessagesPath'
import NotFound from '@/pages/NotFound'
import { SignInToView } from '@/components/SignInToView'
import { cleanLocationParts, formatLocation } from '@/lib/location'

interface PublicJobSeeker {
  id: string; slug?: string; name: string; headline: string; location: string
  openToWork: boolean; gradient: string; skills: string[]
  experienceYears: number; preferredRole: string
  experience: { title: string; org: string; period: string; desc: string }[]
  education: { school: string; degree: string; period: string; detail: string }[]
  projects: { name: string; desc: string; tags: string[] }[]
  certifications: string[]; achievements: string[]
  links: { linkedin: string; github: string; website: string }
  noticePeriod?: string; workPreference?: string; whyFit?: string
}

function list<T>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[]
  if (typeof val === 'string') { try { const parsed: unknown = JSON.parse(val); return Array.isArray(parsed) ? parsed as T[] : [] } catch { return [] } }
  return []
}

function fromShared(row: SharedJobSeeker): PublicJobSeeker {
  return {
    id: row.id,
    name: row.full_name || 'Member',
    headline: row.headline || row.preferred_role || 'Open to opportunities',
    location: formatLocation(row.city, row.state),
    openToWork: row.is_open_to_work ?? false,
    gradient: GRADIENTS[row.id.charCodeAt(0) % GRADIENTS.length],
    skills: list<string>(row.skills).filter((x) => typeof x === 'string'),
    experienceYears: Number(row.experience_years) || 0,
    preferredRole: row.preferred_role || '',
    experience: list(row.experience),
    education: list(row.education),
    projects: list(row.projects),
    certifications: list<string>(row.certifications),
    achievements: list<string>(row.achievements),
    links: { linkedin: '', github: '', website: '' },
    whyFit: row.about || undefined,
  }
}

async function resolveUserId(paramId: string): Promise<string | null> {
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  if (UUID_RE.test(paramId)) return paramId
  const { data } = await supabase.from('public_profiles').select('id').eq('slug', paramId).maybeSingle()
  if (data?.id) return data.id
  const { data: fallback } = await supabase.from('public_profiles').select('id').ilike('slug', `%/${paramId}`).maybeSingle()
  return fallback?.id ?? null
}

export default function JobSeekerPublic() {
  const { id: paramId } = useParams()
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const { startConversation } = useApp()
  const messagesPath = useMessagesPath()
  const caps = useCapabilities()
  const messaging = useBusy()
  const loading = usePageLoading(400)
  const [seeker, setSeeker] = useState<PublicJobSeeker | null>(null)
  const [loadingData, setLoadingData] = useState(true)
  const [viaLink, setViaLink] = useState(false)
  const [limited, setLimited] = useState<{ name: string; location: string } | null>(null)

  useEffect(() => {
    if (viaLink && seeker) applyHead({ title: `${seeker.name} | DirectRefer`, description: 'A profile shared from DirectRefer.', robots: 'noindex, nofollow', pathname: window.location.pathname })
  }, [viaLink, seeker])

  useEffect(() => {
    if (!paramId) return
    const fetchSeeker = async () => {
      setLoadingData(true)
      setLimited(null)
      try {
        const userId = await resolveUserId(paramId)
        if (!userId) { setLoadingData(false); return }
        const { data: profileData } = await supabase
          .from('profiles_job_seeker')
          .select('user_id, headline, preferred_role, is_open_to_work, skills, experience_years, experience, education, projects, certifications, achievements, portfolio_url, github_url, website, notice_period, work_preference, why_me')
          .eq('user_id', userId)
          .maybeSingle()
        if (!profileData) {
          const code = landedShareCode()
          const shared = code ? await fetchSharedJobSeeker(code, userId) : null
          if (shared) {
            setSeeker(fromShared(shared))
            setViaLink(true)
          } else {
            const { data: basic } = await supabase.from('public_profiles').select('full_name, city, state').eq('id', userId).maybeSingle()
            if (basic?.full_name) setLimited({ name: basic.full_name, location: formatLocation(basic.city, basic.state) })
          }
          setLoadingData(false)
          return
        }

        const { data: userData } = await supabase
          .from('public_profiles')
          .select('full_name, city, state, country, slug, banner_theme')
          .eq('id', userId)
          .maybeSingle()

        const safeJson = <T,>(val: unknown): T[] => {
          if (Array.isArray(val)) return val as T[]
          if (typeof val === 'string') { try { return JSON.parse(val) as T[] } catch { return [] } }
          return []
        }

        const city = userData?.city ?? ''
        const state = userData?.state ?? ''
        const locationParts = cleanLocationParts(city, state)
        const gradientIndex = userId ? userId.charCodeAt(0) % GRADIENTS.length : 0

        setSeeker({
          id: userId,
          slug: userData?.slug || undefined,
          name: userData?.full_name || 'Member',
          headline: profileData.headline || profileData.preferred_role || 'Open to opportunities',
          location: locationParts.join(', ') || 'Remote',
          openToWork: profileData.is_open_to_work ?? false,
          gradient: GRADIENTS[gradientIndex],
          skills: Array.isArray(profileData.skills) ? profileData.skills : [],
          experienceYears: profileData.experience_years ?? 0,
          preferredRole: profileData.preferred_role || '',
          experience: safeJson<{ title: string; org: string; period: string; desc: string }>(profileData.experience),
          education: safeJson<{ school: string; degree: string; period: string; detail: string }>(profileData.education),
          projects: safeJson<{ name: string; desc: string; tags: string[] }>(profileData.projects),
          certifications: Array.isArray(profileData.certifications) ? profileData.certifications : safeJson(profileData.certifications),
          achievements: Array.isArray(profileData.achievements) ? profileData.achievements : safeJson(profileData.achievements),
          links: {
            linkedin: profileData.portfolio_url || '',
            github: profileData.github_url || '',
            website: profileData.website || '',
          },
          noticePeriod: profileData.notice_period || undefined,
          workPreference: profileData.work_preference || undefined,
          whyFit: profileData.why_me || undefined,
        })
      } catch {
        setSeeker(null)
      }
      setLoadingData(false)
    }
    fetchSeeker()
  }, [paramId])

  if (loading || loadingData) return <ProfileSkeleton />

  if (!seeker && limited && user) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6">
        <BackButton label="Back" />
        <EmptyState
          icon={Lock}
          title={limited.name}
          description={`${limited.location ? `${limited.location}. ` : ''}This job seeker's full profile is not open to you yet. You can see it once they turn on Open to work or send you a referral request.`}
        />
      </div>
    )
  }

  if (!seeker) return !user && !authLoading ? <SignInToView /> : <NotFound />

  const isOwnProfile = user?.id === seeker.id

  const validExp = seeker.experience.filter((e) => (e.title && e.title.trim() && e.title.trim() !== '.') || (e.org && e.org.trim() && e.org.trim() !== '.'))
  const linkedin = profileLink(seeker.links.linkedin, 'linkedin')
  const github = profileLink(seeker.links.github, 'github')
  const website = safeHref(seeker.links.website)
  const hasLinks = !!(linkedin || github || website)
  const years = yearsLabel(seeker.experienceYears)
  const intro = profileIntro(seeker.headline, seeker.whyFit, validExp)
  const linkClass = 'focus-ring inline-flex h-9 items-center gap-2 rounded-md border border-[hsl(var(--surface-border))] px-3.5 text-[13px] font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary'

  const facts = [
    seeker.preferredRole ? { label: 'Looking for', value: seeker.preferredRole } : null,
    seeker.experienceYears > 0 ? { label: 'Experience', value: `${seeker.experienceYears} year${seeker.experienceYears === 1 ? '' : 's'}` } : null,
    seeker.noticePeriod ? { label: 'Notice period', value: seeker.noticePeriod } : null,
    seeker.workPreference ? { label: 'Work preference', value: seeker.workPreference } : null,
    seeker.location ? { label: 'Location', value: seeker.location } : null,
  ].filter((f): f is { label: string; value: string } => f !== null)

  const openConversation = (draft?: string) => messaging.run(async () => {
    const convId = await startConversation(seeker.id)
    if (!convId) return
    navigate(`${messagesPath}?conversation=${convId}${draft ? `&draft=${encodeURIComponent(draft)}` : ''}`)
  }, draft ? 'offer' : 'message')

  return (
    <ProfilePage>
      <BackButton />

      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        <ProfileHero
          avatar={<GAvatar name={seeker.name} userId={seeker.id} className="size-16 text-lg sm:size-[72px] sm:text-xl" />}
          title={seeker.name}
          subtitle={intro.position ? <span className="min-w-0 break-words">{intro.position}</span> : undefined}
          meta={seeker.location ? <MetaItem icon={<MapPin aria-hidden />}>{seeker.location}</MetaItem> : undefined}
          badges={(seeker.openToWork || years || seeker.noticePeriod || seeker.workPreference) ? <>
            {seeker.openToWork && <ProfileBadge tone="success"><span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden /> Open to work</ProfileBadge>}
            {years && <ProfileBadge><Briefcase aria-hidden /> {years}</ProfileBadge>}
            {seeker.noticePeriod && <ProfileBadge><Clock aria-hidden /> {seeker.noticePeriod}</ProfileBadge>}
            {seeker.workPreference && <ProfileBadge>{seeker.workPreference}</ProfileBadge>}
          </> : undefined}
          actions={!user ? (
            <Button asChild><Link to="/login">Sign in to message</Link></Button>
          ) : !isOwnProfile ? <>
            {caps.individual && caps.canViewCandidates && (
              <Button loading={messaging.busyKey === 'offer'} disabled={messaging.busy} onClick={() => {
                const firstName = seeker.name.split(' ')[0] || 'there'
                const roleText = seeker.preferredRole ? ` for ${seeker.preferredRole} roles` : ''
                openConversation(`Hi ${firstName}, I saw your profile on DirectRefer and I'd be glad to refer you${roleText} at my company. Send me a referral request with the role you want and I'll take it from there.`)
              }}>
                <Send className="mr-1.5 h-4 w-4" aria-hidden /> Offer a referral
              </Button>
            )}
            <Button variant="secondary" loading={messaging.busyKey === 'message'} disabled={messaging.busy} onClick={() => openConversation()}>
              <MessageSquare className="mr-1.5 h-4 w-4" aria-hidden /> Message
            </Button>
          </> : undefined}
        />
      </motion.div>

      <ProfileColumns
        main={<>
          <ProfileSheet>
            <ProfileSection title="About" empty={!intro.about}>
              <ExpandableText text={intro.about} />
            </ProfileSection>

            <ProfileSection title="Experience" empty={validExp.length === 0}>
              <ProfileTimeline
                items={validExp.map((e) => {
                  const org = e.org && e.org.trim() && e.org.trim() !== '.' ? e.org : ''
                  const title = e.title && e.title.trim() && e.title.trim() !== '.' ? e.title.replace(/^[|\s]+/, '') : ''
                  return {
                    title: title || org,
                    sub: title ? org : '',
                    period: e.period && e.period.trim() ? e.period.trim() : 'Present',
                    body: e.desc ? <ExpandableText text={tidyDescription(e.desc)} lines={3} threshold={220} className="mt-2 [&_p]:text-[13px] [&_p]:text-muted-foreground" /> : undefined,
                  }
                })}
              />
            </ProfileSection>

          </ProfileSheet>
        </>}
        aside={<>
          <ProfileSheet>
            <ProfileSection title="At a glance" empty={facts.length === 0}>
              <ProfileFacts items={facts} />
            </ProfileSection>

            <ProfileSection title="Skills" empty={seeker.skills.length === 0}>
              <SkillChips skills={seeker.skills} max={12} expandable wrap />
            </ProfileSection>

            <ProfileSection title="Projects" empty={seeker.projects.length === 0}>
              <ul className="space-y-5">
                {seeker.projects.map((p, i) => (
                  <li key={i} className="min-w-0">
                    <h3 className="break-words text-sm font-semibold text-foreground">{p.name}</h3>
                    {p.desc && <ExpandableText text={tidyDescription(p.desc)} lines={3} threshold={220} className="mt-1 [&_p]:text-[13px] [&_p]:text-muted-foreground" />}
                    <SkillChips skills={p.tags} max={4} label="Tags" className="mt-2.5" />
                  </li>
                ))}
              </ul>
            </ProfileSection>

            <ProfileSection title="Education" empty={seeker.education.length === 0}>
              <ul className="space-y-3.5">
                {seeker.education.map((e, i) => (
                  <li key={i}>
                    <div className="break-words text-sm font-semibold">{e.school}</div>
                    {e.degree && <div className="break-words text-[13px] text-muted-foreground">{e.degree}</div>}
                    {e.period && <div className="mt-0.5 text-xs tabular-nums text-muted-foreground">{e.period}</div>}
                  </li>
                ))}
              </ul>
            </ProfileSection>

            <ProfileSection title="Certifications" empty={seeker.certifications.length === 0}>
              <CertificationList items={seeker.certifications} />
            </ProfileSection>

            <ProfileSection title="Achievements" empty={seeker.achievements.length === 0}>
              <ul className="space-y-2 text-[13px] leading-relaxed text-muted-foreground">
                {seeker.achievements.map((a, i) => <li key={i} className="break-words">{a}</li>)}
              </ul>
            </ProfileSection>

            <ProfileSection title="Links" empty={!hasLinks}>
              <div className="flex flex-wrap gap-2">
                {linkedin && (
                  <a href={linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden /> LinkedIn
                  </a>
                )}
                {github && (
                  <a href={github} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    <Github className="h-3.5 w-3.5" aria-hidden /> GitHub
                  </a>
                )}
                {website && (
                  <a href={website} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    <Globe className="h-3.5 w-3.5" aria-hidden /> Website
                  </a>
                )}
              </div>
            </ProfileSection>
          </ProfileSheet>
        </>}
      />
    </ProfilePage>
  )
}
