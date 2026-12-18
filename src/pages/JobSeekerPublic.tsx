import { useBusy } from '@/hooks/useBusy'
import { CertificationList } from '@/components/profile/ProfileLists'
import { useState, useEffect } from 'react'
import { safeHref, profileLink } from '@/lib/safeHref'
import { useParams, useNavigate } from 'react-router'
import { motion } from 'framer-motion'
import {
  ArrowLeft, Briefcase, Clock, ExternalLink, GraduationCap,
  Globe, Github, MapPin, MessageSquare, Send, Sparkles, Star, Trophy,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

import { SkeletonCard } from '@/components/ui/skeleton'
import { GAvatar } from '@/components/ui-kit'
import { ExpandableText, SkillChips } from '@/components/ds'
import { ProfileBadge, ProfileColumns, ProfileHero, ProfilePage, ProfileSection, tidyDescription, yearsLabel } from '@/components/profile/ProfileShell'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { usePageLoading } from '@/hooks/usePageLoading'
import { supabase } from '@/lib/supabase'
import { GRADIENTS, getMessagesPath } from '@/data/constants'
import { getBannerStyle, getProfileTheme } from '@/lib/utils'
import NotFound from '@/pages/NotFound'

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
  const { user } = useAuth()
  const { startConversation, role } = useApp()
  const messaging = useBusy()
  const loading = usePageLoading(400)
  const [seeker, setSeeker] = useState<PublicJobSeeker | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [bannerTheme, setBannerTheme] = useState<string | null>(null)
  const [loadingData, setLoadingData] = useState(true)

  useEffect(() => {
    if (!paramId) return
    const fetchSeeker = async () => {
      setLoadingData(true)
      try {
        const userId = await resolveUserId(paramId)
        if (!userId) { setLoadingData(false); return }
        setUserId(userId)
        const { data: profileData } = await supabase
          .from('profiles_job_seeker')
          .select('user_id, headline, preferred_role, is_open_to_work, skills, experience_years, experience, education, projects, certifications, achievements, portfolio_url, github_url, website, notice_period, work_preference, why_me')
          .eq('user_id', userId)
          .maybeSingle()
        if (!profileData) { setLoadingData(false); return }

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
        const locationParts = [city, state].filter(Boolean)
        const gradientIndex = userId ? userId.charCodeAt(0) % GRADIENTS.length : 0
        setBannerTheme(userData?.banner_theme ?? null)

        setSeeker({
          id: userId,
          slug: userData?.slug || undefined,
          name: userData?.full_name || 'Job Seeker',
          headline: profileData.headline || profileData.preferred_role || 'Job Seeker',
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

  if (loading || loadingData) {
    return (
      <div className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <SkeletonCard />
        </div>
      </div>
    )
  }

  if (!seeker) return <NotFound />

  const isOwnProfile = user?.id === seeker.id

  const validExp = seeker.experience.filter((e) => (e.title && e.title.trim() && e.title.trim() !== '.') || (e.org && e.org.trim() && e.org.trim() !== '.'))
  const hasLinks = !!(profileLink(seeker.links.linkedin, 'linkedin') || profileLink(seeker.links.github, 'github') || safeHref(seeker.links.website))
  const years = yearsLabel(seeker.experienceYears)

  const openConversation = (draft?: string) => messaging.run(async () => {
    const convId = await startConversation(seeker.id)
    if (!convId) return
    navigate(`${getMessagesPath(role)}?conversation=${convId}${draft ? `&draft=${encodeURIComponent(draft)}` : ''}`)
  }, draft ? 'offer' : 'message')

  return (
    <ProfilePage>
      <button onClick={() => window.history.length > 1 ? navigate(-1) : navigate('/')} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <ProfileHero
          bannerStyle={getBannerStyle(userId, bannerTheme).style}
          avatar={<GAvatar name={seeker.name} color={getProfileTheme(bannerTheme).color} className="h-20 w-20 border-4 border-card text-xl sm:h-24 sm:w-24 sm:text-2xl" />}
          title={seeker.name}
          subtitle={<>
            {seeker.headline && <span className="min-w-0 break-words">{seeker.headline}</span>}
            {seeker.headline && seeker.location && <span aria-hidden>·</span>}
            {seeker.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 shrink-0" /> {seeker.location}</span>}
          </>}
          badges={(seeker.openToWork || years || seeker.noticePeriod || seeker.workPreference) ? <>
            {seeker.openToWork && <ProfileBadge tone="success"><span className="h-1.5 w-1.5 rounded-full bg-success" /> Open to work</ProfileBadge>}
            {years && <ProfileBadge><Briefcase /> {years}</ProfileBadge>}
            {seeker.noticePeriod && <ProfileBadge><Clock /> {seeker.noticePeriod}</ProfileBadge>}
            {seeker.workPreference && <ProfileBadge><Briefcase /> {seeker.workPreference}</ProfileBadge>}
          </> : undefined}
          actions={!isOwnProfile ? <>
            {role === 'professional' && (
              <Button className="bg-primary" loading={messaging.busyKey === 'offer'} disabled={messaging.busy} onClick={() => {
                const firstName = seeker.name.split(' ')[0] || 'there'
                const roleText = seeker.preferredRole ? ` for ${seeker.preferredRole} roles` : ''
                openConversation(`Hi ${firstName}, I saw your profile on DirectRefer and I'd be glad to refer you${roleText} at my company. Send me a referral request with the role you want and I'll take it from there.`)
              }}>
                <Send className="mr-1.5 h-4 w-4" /> Offer a referral
              </Button>
            )}
            <Button variant="outline" loading={messaging.busyKey === 'message'} disabled={messaging.busy} onClick={() => openConversation()}>
              <MessageSquare className="mr-1.5 h-4 w-4" /> Message
            </Button>
          </> : undefined}
        />
      </motion.div>

      <ProfileColumns
        main={<>
          <ProfileSection title="About" icon={<Sparkles className="h-4 w-4 text-primary" />} empty={!seeker.whyFit}>
            <ExpandableText text={seeker.whyFit ?? ''} />
          </ProfileSection>

          <ProfileSection title="Skills" empty={seeker.skills.length === 0}>
            <SkillChips skills={seeker.skills} max={12} expandable wrap />
          </ProfileSection>

          <ProfileSection title="Experience" icon={<Briefcase className="h-4 w-4 text-primary" />} empty={validExp.length === 0}>
            <ol className="space-y-5">
              {validExp.map((e, i) => {
                const org = e.org && e.org.trim() && e.org.trim() !== '.' ? e.org : ''
                const title = e.title && e.title.trim() && e.title.trim() !== '.' ? e.title.replace(/^[|\s]+/, '') : ''
                return (
                  <li key={i} className="relative border-l border-border pl-4">
                    <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" aria-hidden />
                    {title && <h3 className="text-sm font-medium text-foreground">{title}</h3>}
                    <p className="text-[13px] text-muted-foreground">
                      {org}{org && e.period ? ' · ' : ''}{e.period && e.period.trim() ? e.period.trim() : 'Present'}
                    </p>
                    {e.desc && <ExpandableText text={tidyDescription(e.desc)} lines={3} threshold={220} className="mt-1.5 [&_p]:text-[13px] [&_p]:text-muted-foreground" />}
                  </li>
                )
              })}
            </ol>
          </ProfileSection>

          <ProfileSection title="Projects" empty={seeker.projects.length === 0}>
            <ul className="divide-y divide-border">
              {seeker.projects.map((p, i) => (
                <li key={i} className="py-3 first:pt-0 last:pb-0">
                  <h3 className="text-sm font-medium text-foreground">{p.name}</h3>
                  {p.desc && <ExpandableText text={tidyDescription(p.desc)} lines={3} threshold={220} className="mt-1 [&_p]:text-[13px] [&_p]:text-muted-foreground" />}
                  <SkillChips skills={p.tags} max={4} label="Tags" className="mt-2" />
                </li>
              ))}
            </ul>
          </ProfileSection>
        </>}
        aside={<>
          <ProfileSection title="Education" icon={<GraduationCap className="h-4 w-4 text-primary" />} empty={seeker.education.length === 0}>
            <ul className="space-y-3">
              {seeker.education.map((e, i) => (
                <li key={i}>
                  <div className="text-sm font-medium">{e.school}</div>
                  <div className="text-[13px] text-muted-foreground">{[e.degree, e.period].filter(Boolean).join(' · ')}</div>
                </li>
              ))}
            </ul>
          </ProfileSection>

          <ProfileSection title="Certifications" icon={<Star className="h-4 w-4 text-amber-400" />} empty={seeker.certifications.length === 0}>
            <CertificationList items={seeker.certifications} />
          </ProfileSection>

          <ProfileSection title="Achievements" icon={<Trophy className="h-4 w-4 text-primary" />} empty={seeker.achievements.length === 0}>
            <ul className="space-y-1.5 text-[13px] text-muted-foreground">
              {seeker.achievements.map((a, i) => <li key={i}>{a}</li>)}
            </ul>
          </ProfileSection>

          <ProfileSection title="Links" empty={!hasLinks}>
            <div className="space-y-2">
              {profileLink(seeker.links.linkedin, 'linkedin') && (
                <a href={profileLink(seeker.links.linkedin, 'linkedin')} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[13px] text-primary hover:underline">
                  <ExternalLink className="h-3.5 w-3.5" /> LinkedIn
                </a>
              )}
              {profileLink(seeker.links.github, 'github') && (
                <a href={profileLink(seeker.links.github, 'github')} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[13px] text-primary hover:underline">
                  <Github className="h-3.5 w-3.5" /> GitHub
                </a>
              )}
              {safeHref(seeker.links.website) && (
                <a href={safeHref(seeker.links.website)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[13px] text-primary hover:underline">
                  <Globe className="h-3.5 w-3.5" /> Website
                </a>
              )}
            </div>
          </ProfileSection>
        </>}
      />
    </ProfilePage>
  )
}
