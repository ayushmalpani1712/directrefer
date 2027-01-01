import { useBusy } from '@/hooks/useBusy'
import { useState, useEffect } from 'react'
import { profileLink } from '@/lib/safeHref'
import { PROFESSIONAL_DIRECTORY_VIEW, PROFESSIONAL_PUBLIC_SELECT, PROFESSIONAL_PUBLIC_VIEW } from '@/lib/publicColumns'
import { isProfessionalVerified } from '@/lib/professionalRules'
import { Link, useNavigate, useParams } from 'react-router'
import {
  BadgeCheck, Bookmark, BookmarkCheck, Briefcase,
  Globe, Linkedin, Lock, Mail, MapPin, MessageSquare, Phone, Send, TrendingUp,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button, ExpandableText, SkillChips, BackButton, IconButton } from '@/components/ds'
import { normalizeExperience, type ExperienceEntry } from '@/lib/proExperience'
import { MetaItem, ProfileColumns, ProfileFacts, ProfileHero, ProfilePage, ProfileSection, ProfileSheet, ProfileSkeleton, ProfileStats, ProfileTimeline, yearsLabel } from '@/components/profile/ProfileShell'
import { Progress } from '@/components/ui/progress'

import { CompanyChip, GAvatar } from '@/components/ui-kit'
import { SafetyMenu } from '@/components/SafetyMenu'
import { TrustBadge } from '@/components/TrustBadge'
import { TrustLabel, VouchButton } from '@/components/TrustLabel'
import { useTrustScore } from '@/hooks/useTrustScore'
import { useApp } from '@/context/AppContext'
import { usePageLoading } from '@/hooks/usePageLoading'
import { supabase } from '@/lib/supabase'
import { fetchContactDetails } from '@/lib/privateFields'
import { useMessagesPath } from '@/hooks/useMessagesPath'
import { calculateReputationScore, BADGE_DEFINITIONS, type Professional } from '@/data/constants'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'
import NotFound from '@/pages/NotFound'
import { replySpeed, statValue } from '@/lib/proStats'
import { canTakeRequest, slotsLeft } from '@/lib/professionalRules'
import { formatLocation } from '@/lib/location'
import { cleanCompanyName, cleanJobTitle } from '@/lib/identityLabels'

interface PublicProfessional {
  id: string; slug?: string; name: string; designation: string; company: string; location: string
  yearsExp: number; verified: boolean; gradient: string; bio: string; skills: string[]
  openPositions: string[]; openForReferrals: boolean; maxPerMonth: number
  usedThisMonth: number; referralDuration: string; avgReplyHours: number | null
  referralsCompleted: number; rating: number | null; linkedinUrl: string; githubUrl: string
  email: string; phone: string; whatsapp: string
  responseRate?: number | null; successRate?: number | null; joinedDaysAgo?: number; referralPolicy?: string
  trustScore?: number; trustTier?: 'verified' | 'provisional' | 'unverified'
  experience?: ExperienceEntry[]
}

function toProfessional(p: PublicProfessional): Professional {
  return {
    id: p.id, slug: p.slug, name: p.name, designation: p.designation, company: p.company,
    industry: '', location: p.location, yearsExp: p.yearsExp, skills: p.skills,
    responseRate: p.responseRate ?? null, avgReplyHours: p.avgReplyHours,
    referralsCompleted: p.referralsCompleted, rating: p.rating, reviews: 0,
    verified: p.verified, openForReferrals: p.openForReferrals, isOpenToWork: false,
    maxPerMonth: p.maxPerMonth, usedThisMonth: p.usedThisMonth,
    successRate: p.successRate ?? null, followers: 0,
    joinedDaysAgo: p.joinedDaysAgo ?? 0, activityScore: 0,
    referralPolicy: p.referralPolicy ?? '', openPositions: p.openPositions,
    bio: p.bio, badges: [], gradient: p.gradient, phone: p.phone,
    whatsapp: p.whatsapp, email: p.email, hiringTimeline: [],
    referralDuration: p.referralDuration, linkedinUrl: p.linkedinUrl,
    githubUrl: p.githubUrl,
  }
}

function usualReply(hours: number | null): string {
  if (hours === null) return 'New'
  if (hours < 24) return `${Math.max(1, Math.round(hours))}h`
  return `${Math.max(1, Math.round(hours / 24))}d`
}

async function resolveUserId(paramId: string): Promise<string | null> {
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  if (UUID_RE.test(paramId)) return paramId
  const { data } = await supabase.from('public_profiles').select('id').eq('slug', paramId).maybeSingle()
  if (data?.id) return data.id
  const { data: fallback } = await supabase.from('public_profiles').select('id').ilike('slug', `%/${paramId}`).maybeSingle()
  return fallback?.id ?? null
}

export default function ProfessionalPublic() {
  const { id: paramId } = useParams()
  const navigate = useNavigate()
  const app = useApp()
  const messaging = useBusy()
  const messagesPath = useMessagesPath()
  const { user, loading: authLoading } = useAuth()
  const canRequest = !user || app?.role === 'individual'
  const { bookmarks, toggleBookmark, requests } = app ?? {}
  const loading = usePageLoading(400)
  const [pro, setPro] = useState<PublicProfessional | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const companyLogoUrl = app?.professionals?.find((x) => x.id === userId)?.companyLogoUrl
  const [viewerLinkedin, setViewerLinkedin] = useState<string | null>(null)
  const [workEmailVerified, setWorkEmailVerified] = useState(false)
  const [loadingData, setLoadingData] = useState(true)
  const [contactUnlocked, setContactUnlocked] = useState(false)

  useEffect(() => {
    if (!paramId || authLoading) return
    const fetchPro = async () => {
      setLoadingData(true)
      try {
        const userId = await resolveUserId(paramId)
        if (!userId) { setLoadingData(false); return }
        setUserId(userId)
        const { data } = await supabase
          .from(user ? PROFESSIONAL_DIRECTORY_VIEW : PROFESSIONAL_PUBLIC_VIEW)
          .select(PROFESSIONAL_PUBLIC_SELECT)
          .eq('user_id', userId)
          .maybeSingle()
        if (!data) { setLoadingData(false); return }
        const userQuery = user
          ? supabase
              .from('users')
              .select('full_name, city, state, country, linkedin, slug, verified, professional_verified, work_email_verified, banner_theme')
              .eq('id', userId)
              .maybeSingle()
          : supabase
              .from('public_profiles')
              .select('full_name, city, state, country, has_linkedin, slug, verified, professional_verified, work_email_verified, banner_theme')
              .eq('id', userId)
              .maybeSingle()
        const { data: userData } = (await userQuery) as unknown as {
          data: {
            full_name?: string | null
            city?: string | null
            state?: string | null
            linkedin?: string | null
            has_linkedin?: boolean | null
            slug?: string | null
            verified?: boolean | null
            professional_verified?: boolean | null
            work_email_verified?: boolean | null
            banner_theme?: string | null
          } | null
        }
        const locationParts = formatLocation(userData?.city, userData?.state)
        setViewerLinkedin(userData?.linkedin ?? (userData?.has_linkedin ? 'linked' : null))
        setWorkEmailVerified(!!userData?.work_email_verified)
        let companyVisible = data.hide_company !== true
        let contact: { email?: string | null; mobile?: string | null } | null = null
        let accepted = false
        if (user && user.id !== userId) {
          const { data: acceptedRef } = await supabase
            .from('referrals')
            .select('id')
            .eq('requester_id', user.id)
            .eq('professional_id', userId)
            .in('status', ['accepted', 'referral_submitted', 'application_submitted'])
            .limit(1)
          accepted = !!acceptedRef?.length
        }
        if (accepted) {
          companyVisible = true
          const c = (await fetchContactDetails([userId])).get(userId)
          contact = c ? { email: c.email, mobile: c.mobile } : null
        }
        setContactUnlocked(accepted)
        let experience: ExperienceEntry[] = []
        if (user) {
          const { data: exp } = await supabase.from(PROFESSIONAL_DIRECTORY_VIEW).select('experience').eq('user_id', userId).maybeSingle()
          experience = normalizeExperience((exp as { experience?: unknown } | null)?.experience)
        }
        setPro({
          id: userId,
          slug: userData?.slug || undefined,
          name: userData?.full_name || 'Member',
          designation: cleanJobTitle(data.job_title),
          company: companyVisible ? cleanCompanyName(data.company_name) : '',
          location: locationParts || '',
          yearsExp: data.years_experience || 0,
          verified: isProfessionalVerified(userData),
          gradient: ' ',
          bio: data.bio || '',
          skills: Array.isArray(data.skills) ? data.skills : [],
          openPositions: Array.isArray(data.open_positions) ? data.open_positions : [],
          openForReferrals: data.open_for_referrals ?? false,
          maxPerMonth: data.referral_capacity || 5,
          usedThisMonth: data.referrals_used || 0,
          referralDuration: '2 weeks',
          avgReplyHours: null,
          referralsCompleted: data.referrals_used || 0,
          rating: statValue(data.rating),
          linkedinUrl: userData?.linkedin || '',
          githubUrl: data.github_url || '',
          email: contact?.email || '',
          phone: contact?.mobile || '',
          whatsapp: contact?.mobile || '',
          experience,
        })
      } catch {
        setPro(null)
      }
      setLoadingData(false)
    }
    fetchPro()
  }, [paramId, authLoading, user])

  // V2 trust score
  const { score: trustScore } = useTrustScore(pro?.id)

  if (loading || loadingData) return <ProfileSkeleton />

  if (!pro) return <NotFound />
  const saved = bookmarks?.includes(pro.id) ?? false
  const hasAcceptedReferral = contactUnlocked

  const years = yearsLabel(pro.yearsExp)
  const open = canTakeRequest(pro)
  const rep = calculateReputationScore(toProfessional(pro))
  const repBadges = rep.badges.map((id) => BADGE_DEFINITIONS.find((b) => b.id === id)).filter((b): b is NonNullable<typeof b> => !!b)
  const companyRequests = requests
    ? requests.filter((r) => {
        const proUser = app?.professionals?.find((x) => x.id === r.professionalId)
        return proUser?.company === pro.company && (r.status === 'requested' || r.status === 'under_review')
      }).length
    : 0
  const contactRows = [
    { icon: Phone, label: 'Phone', value: pro.phone },
    { icon: MessageSquare, label: 'WhatsApp', value: pro.whatsapp },
    { icon: Mail, label: 'Email', value: pro.email },
  ]
  const linkClass = 'focus-ring inline-flex h-9 items-center gap-2 rounded-md border border-[hsl(var(--surface-border))] px-3.5 text-[13px] font-medium transition-colors'

  return (
    <ProfilePage>
      <BackButton className={cn(user && 'hidden lg:inline-flex')} />

      <div>
        <ProfileHero
          avatar={<GAvatar name={pro.name} userId={pro.id} className="size-16 text-lg sm:size-[72px] sm:text-xl" />}
          title={<span className="inline-flex max-w-full items-center gap-2"><span className="break-words">{pro.name}</span>{pro.verified && <BadgeCheck className="h-5 w-5 shrink-0 text-primary" aria-label="Work email verified" />}</span>}
          subtitle={<>
            {pro.designation && <span className="break-words">{pro.designation}</span>}
            {pro.designation && pro.company && <span aria-hidden>at</span>}
            {pro.company && <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground"><CompanyChip name={pro.company} logoUrl={companyLogoUrl} className="h-5 w-5 text-[8px]" /><span className="truncate">{pro.company}</span></span>}
          </>}
          meta={(pro.location || years) ? <>
            {pro.location && <MetaItem icon={<MapPin aria-hidden />}>{pro.location}</MetaItem>}
            {years && <MetaItem icon={<Briefcase aria-hidden />}>{years}</MetaItem>}
          </> : undefined}
          badges={(trustScore || userId) ? <>
            {trustScore && <TrustBadge tier={trustScore.tier} score={trustScore.score} showScore />}
            {userId && (
              <TrustLabel
                professionalId={userId}
                linkedin={viewerLinkedin ?? pro.linkedinUrl}
                workEmailVerified={workEmailVerified}
              />
            )}
          </> : undefined}
          actions={<>
            {userId && user && user.id !== userId && (
              <VouchButton professionalId={userId} />
            )}
            <IconButton label={saved ? 'Remove from bookmarks' : 'Save to bookmarks'} variant="secondary" size="icon" className="rounded-full" onClick={() => { toggleBookmark?.(pro.id); toast(saved ? 'Removed from bookmarks' : 'Saved to bookmarks') }}>
              {saved ? <BookmarkCheck className="h-4.5 w-4.5 text-primary" /> : <Bookmark className="h-4.5 w-4.5" />}
            </IconButton>
            <SafetyMenu targetId={pro.id} targetName={pro.name} />
          </>}
        />
      </div>

      <ProfileStats
        items={[
          { label: 'Trust score', value: trustScore ? trustScore.score : 'New' },
          { label: 'Slots left this month', value: `${slotsLeft(pro)} of ${pro.maxPerMonth}` },
          ...(pro.avgReplyHours !== null ? [{ label: 'Usual reply', value: usualReply(pro.avgReplyHours) }] : []),
          ...(pro.yearsExp > 0 ? [{ label: 'Years of experience', value: pro.yearsExp }] : []),
        ]}
      />

      {companyRequests > 0 && (
        <p className="flex items-center gap-2 rounded-md border border-warning/30 px-4 py-2.5 text-[13px] text-muted-foreground">
          <TrendingUp className="h-4 w-4 shrink-0 text-warning" aria-hidden />
          <span>
            <strong className="font-semibold text-foreground">{companyRequests} candidate{companyRequests !== 1 ? 's' : ''}</strong> {companyRequests === 1 ? 'is' : 'are'} looking for referrals at {pro.company} right now
          </span>
        </p>
      )}

      <ProfileColumns
        main={<>
          <ProfileSheet>
            <ProfileSection title="About" empty={!pro.bio?.trim()}>
              <ExpandableText text={pro.bio ?? ''} />
            </ProfileSection>

            <ProfileSection title="Experience" empty={(pro.experience?.length ?? 0) === 0}>
              <ProfileTimeline
                items={(pro.experience ?? []).map((e) => ({
                  title: e.title || e.org,
                  sub: e.title ? e.org : '',
                  period: e.period,
                  body: e.desc ? <p className="mt-2 break-words text-sm leading-relaxed text-v3-mute">{e.desc}</p> : undefined,
                }))}
              />
            </ProfileSection>

            <ProfileSection title="Skills and technologies" empty={pro.skills.length === 0}>
              <SkillChips skills={pro.skills} max={12} expandable wrap />
            </ProfileSection>

            <ProfileSection title="Current openings" empty={pro.openPositions.length === 0}>
              <ul className="divide-y divide-[hsl(var(--surface-border))]">
                {pro.openPositions.map((o) => (
                  <li key={o} className="flex min-w-0 items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <CompanyChip name={pro.company} logoUrl={companyLogoUrl} className="h-9 w-9 shrink-0 rounded-full text-xs" />
                    <div className="min-w-0">
                      <div className="break-words text-sm font-semibold">{o}</div>
                      {pro.location && <div className="truncate text-xs text-muted-foreground">{pro.location}</div>}
                    </div>
                  </li>
                ))}
              </ul>
            </ProfileSection>

            <ProfileSection title={<>Trust badges <span className="text-xs font-normal tabular-nums text-muted-foreground">{rep.score}/100 reputation</span></>} empty={repBadges.length === 0}>
              <div className="flex flex-wrap gap-2">
                {repBadges.map((def) => (
                  <span key={def.id} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[hsl(var(--surface-border))] px-3 text-xs font-medium" title={def.description}>
                    <span aria-hidden>{def.icon}</span> {def.label}
                  </span>
                ))}
              </div>
            </ProfileSection>
          </ProfileSheet>
        </>}
        aside={<>
          <ProfileSheet>
            <ProfileSection title="Ask for a referral">
              <div className="space-y-4">
                <div>
                  <div className="flex items-baseline justify-between text-[13px]">
                    <span className="text-muted-foreground">Slots used this month</span>
                    <span className="font-semibold tabular-nums">{pro.usedThisMonth} / {pro.maxPerMonth}</span>
                  </div>
                  <Progress value={pro.maxPerMonth > 0 ? Math.min(100, (pro.usedThisMonth / pro.maxPerMonth) * 100) : 100} aria-label="Slots used this month" className="mt-2 h-1.5" />
                  <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                    {open
                      ? `${slotsLeft(pro)} referral slots remaining. Requests are reviewed in the order received.`
                      : slotsLeft(pro) > 0 ? 'Not taking requests right now. You can still send a message.' : 'Fully booked for this month. Check back later or send a message.'}
                  </p>
                </div>
                <ProfileFacts
                  items={[
                    { label: 'Reply time', value: replySpeed(pro.avgReplyHours) ?? 'New here, no reply history yet' },
                    { label: 'Referral window', value: pro.referralDuration },
                  ]}
                />
                <div className="space-y-2">
                  {canRequest ? (
                    <Button size="lg" block className="h-11" disabled={!open} asChild={open}>
                      {open
                        ? <Link to={`/app/request-referral/${pro.id}`}><Send className="mr-1.5 h-4 w-4" aria-hidden /> Request referral</Link>
                        : <span>{slotsLeft(pro) > 0 ? 'Not taking requests' : 'Fully booked'}</span>}
                    </Button>
                  ) : (
                    <p className="text-xs leading-relaxed text-muted-foreground">Only job seekers can send a referral request. You can still send a message.</p>
                  )}
                  <Button variant="secondary" size="lg" block className="h-11" loading={messaging.busy} onClick={() => messaging.run(async () => {
                    const convId = await app.startConversation(pro.id)
                    if (convId) navigate(`${messagesPath}?conversation=${convId}`)
                  })}><MessageSquare className="mr-1.5 h-4 w-4" aria-hidden /> Message</Button>
                </div>
              </div>
            </ProfileSection>

            <ProfileSection title="Contact">
              <ul className="space-y-3">
                {contactRows.map((row) => (
                  <li key={row.label} className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-[hsl(var(--surface-border))] text-muted-foreground">
                      <row.icon className="h-4 w-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs text-muted-foreground">{row.label}</div>
                      {hasAcceptedReferral && user
                        ? <div className={cn('break-all text-sm font-medium', !row.value && 'text-muted-foreground')}>{row.value || 'Not provided'}</div>
                        : <div className="text-sm font-medium text-muted-foreground" aria-label="Hidden">••••••••</div>}
                    </div>
                    {!(hasAcceptedReferral && user) && <Lock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
                  </li>
                ))}
              </ul>
              {!(hasAcceptedReferral && user) && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Contact details unlock once your referral request is accepted.</p>}
            </ProfileSection>

            <ProfileSection title="Links">
              {hasAcceptedReferral ? (
                <div className="flex flex-wrap gap-2">
                  {pro.linkedinUrl ? (
                    <a href={profileLink(pro.linkedinUrl, 'linkedin')} target="_blank" rel="noopener noreferrer" className={cn(linkClass, 'text-foreground hover:border-primary/40 hover:text-primary')}><Linkedin className="h-3.5 w-3.5" aria-hidden /> LinkedIn</a>
                  ) : (
                    <span className={cn(linkClass, 'text-muted-foreground')}><Linkedin className="h-3.5 w-3.5" aria-hidden /> LinkedIn</span>
                  )}
                  {pro.githubUrl ? (
                    <a href={profileLink(pro.githubUrl, 'github')} target="_blank" rel="noopener noreferrer" className={cn(linkClass, 'text-foreground hover:border-primary/40 hover:text-primary')}><Globe className="h-3.5 w-3.5" aria-hidden /> Portfolio</a>
                  ) : (
                    <span className={cn(linkClass, 'text-muted-foreground')}><Globe className="h-3.5 w-3.5" aria-hidden /> Portfolio</span>
                  )}
                </div>
              ) : (
                <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground"><Linkedin className="h-3.5 w-3.5 shrink-0" aria-hidden /> <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden /> Profile links hidden until you're accepted</p>
              )}
            </ProfileSection>
          </ProfileSheet>
        </>}
      />
    </ProfilePage>
  )
}
