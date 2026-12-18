import { useBusy } from '@/hooks/useBusy'
import { useState, useEffect } from 'react'
import { profileLink } from '@/lib/safeHref'
import { PROFESSIONAL_DIRECTORY_VIEW, PROFESSIONAL_PUBLIC_SELECT, PROFESSIONAL_PUBLIC_VIEW } from '@/lib/publicColumns'
import { isProfessionalVerified, replyHours } from '@/lib/professionalRules'
import { Link, useNavigate, useParams } from 'react-router'
import { motion } from 'framer-motion'
import {
  ArrowLeft, BadgeCheck, Bookmark, BookmarkCheck, Briefcase, Calendar,
  Globe, Linkedin, MapPin, MessageSquare, Phone, Send, TrendingUp, Star,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ExpandableText, SkillChips } from '@/components/ds'
import { normalizeExperience, type ExperienceEntry } from '@/lib/proExperience'
import { MetaItem, ProfileHero, ProfilePage, ProfileSection, yearsLabel } from '@/components/profile/ProfileShell'
import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'

import { SkeletonCard } from '@/components/ui/skeleton'
import { CompanyChip, GAvatar, ReportDialog } from '@/components/ui-kit'
import { TrustBadge } from '@/components/TrustBadge'
import { TrustLabel, VouchButton } from '@/components/TrustLabel'
import { useTrustScore } from '@/hooks/useTrustScore'
import { useApp } from '@/context/AppContext'
import { usePageLoading } from '@/hooks/usePageLoading'
import { supabase } from '@/lib/supabase'
import { fetchContactDetails } from '@/lib/privateFields'
import { getMessagesPath, calculateReputationScore, BADGE_DEFINITIONS, type Professional } from '@/data/constants'
import { useAuth } from '@/context/AuthContext'
import { getBannerStyle, getProfileTheme } from '@/lib/utils'
import NotFound from '@/pages/NotFound'
import { replySpeed, statValue } from '@/lib/proStats'
import { canTakeRequest, slotsLeft } from '@/lib/professionalRules'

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
  const { user, loading: authLoading } = useAuth()
  const { bookmarks, toggleBookmark, requests } = app ?? {}
  const loading = usePageLoading(400)
  const [pro, setPro] = useState<PublicProfessional | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [bannerTheme, setBannerTheme] = useState<string | null>(null)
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
        const locationParts = [userData?.city, userData?.state].filter(Boolean).join(', ')
        setBannerTheme(userData?.banner_theme ?? null)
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
          name: userData?.full_name || 'Professional',
          designation: data.job_title || 'Professional',
          company: companyVisible ? data.company_name || 'Company' : '',
          location: locationParts || '',
          yearsExp: data.years_experience || 0,
          verified: isProfessionalVerified(userData),
          gradient: 'from-[var(--logo)] to-[var(--logo-fallback)]',
          bio: data.bio || '',
          skills: Array.isArray(data.skills) ? data.skills : [],
          openPositions: Array.isArray(data.open_positions) ? data.open_positions : [],
          openForReferrals: data.open_for_referrals ?? false,
          maxPerMonth: data.referral_capacity || 5,
          usedThisMonth: data.referrals_used || 0,
          referralDuration: '2 weeks',
          avgReplyHours: replyHours(data.avg_reply_hours),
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

  if (loading || loadingData) {
    return (
      <div className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <SkeletonCard />
        </div>
      </div>
    )
  }

  if (!pro) return <NotFound />
  const saved = bookmarks?.includes(pro.id) ?? false
  const hasAcceptedReferral = contactUnlocked

  const years = yearsLabel(pro.yearsExp)
  return (
    <ProfilePage>
        <button onClick={() => window.history.length > 1 ? navigate(-1) : navigate('/')} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <ProfileHero
          bannerStyle={getBannerStyle(userId, bannerTheme).style}
          avatar={<GAvatar name={pro.name} color={getProfileTheme(bannerTheme).color} className="h-20 w-20 border-4 border-card text-xl sm:h-24 sm:w-24 sm:text-2xl" />}
          title={<span className="inline-flex max-w-full items-center gap-2"><span className="break-words">{pro.name}</span>{pro.verified && <BadgeCheck className="h-5 w-5 shrink-0 text-sky-500" aria-label="Verified" />}</span>}
          subtitle={<>
            {pro.designation && <span className="break-words">{pro.designation}</span>}
            {pro.designation && pro.company && <span aria-hidden>·</span>}
            {pro.company && <span className="inline-flex min-w-0 items-center gap-1.5"><CompanyChip name={pro.company} className="h-5 w-5 text-[8px]" /><span className="truncate">{pro.company}</span></span>}
          </>}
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
            <Button
              className="bg-primary"
              disabled={!canTakeRequest(pro)}
              asChild={canTakeRequest(pro)}
            >
              {canTakeRequest(pro)
                ? <Link to={`/job-seeker/request-referral/${pro.id}`}><Send className="mr-1.5 h-4 w-4" /> Request Referral</Link>
                : <span>At capacity</span>}
            </Button>
            <Button variant="outline" loading={messaging.busy} onClick={() => messaging.run(async () => {
              const convId = await app.startConversation(pro.id)
              if (convId) navigate(`${getMessagesPath(app.role)}?conversation=${convId}`)
            })}><MessageSquare className="mr-1.5 h-4 w-4" /> Message</Button>
            <Button variant="outline" size="icon" className="rounded-full" aria-label={saved ? 'Remove from bookmarks' : 'Save to bookmarks'} onClick={() => { toggleBookmark?.(pro.id); toast(saved ? 'Removed from bookmarks' : 'Saved to bookmarks') }}>
              {saved ? <BookmarkCheck className="h-4.5 w-4.5 text-primary" /> : <Bookmark className="h-4.5 w-4.5" />}
            </Button>
            <ReportDialog targetUserId={pro.id} targetUserName={pro.name} />
          </>}
          meta={<>
            {pro.location && <MetaItem icon={<MapPin />}>{pro.location}</MetaItem>}
            {years && <MetaItem icon={<Briefcase />}>{years}</MetaItem>}
            {hasAcceptedReferral ? (
              <>
                {pro.linkedinUrl ? (
                  <a href={profileLink(pro.linkedinUrl, 'linkedin')} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-primary hover:underline transition-colors"><Linkedin className="h-3.5 w-3.5" /> LinkedIn</a>
                ) : (
                  <span className="flex items-center gap-1.5 text-muted-foreground"><Linkedin className="h-3.5 w-3.5" /> LinkedIn</span>
                )}
                {pro.githubUrl ? (
                  <a href={profileLink(pro.githubUrl, 'github')} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-primary hover:underline transition-colors"><Globe className="h-3.5 w-3.5" /> Portfolio</a>
                ) : (
                  <span className="flex items-center gap-1.5 text-muted-foreground"><Globe className="h-3.5 w-3.5" /> Portfolio</span>
                )}
              </>
            ) : (
              <span className="flex items-center gap-1.5 text-muted-foreground"><Linkedin className="h-3.5 w-3.5" /> <Globe className="h-3.5 w-3.5" /> Profile links hidden until you're accepted</span>
            )}
          </>}
        />
      </motion.div>

      {/* Reputation badges */}
      {pro && (() => {
        const rep = calculateReputationScore(toProfessional(pro))
        if (rep.badges.length === 0) return null
        return (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card className="">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Star className="h-4 w-4 text-amber-500" />
                  <span className="text-sm font-semibold">Trust Badges</span>
                  <span className="text-xs text-muted-foreground">({rep.score}/100 reputation)</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {rep.badges.map((badgeId) => {
                    const def = BADGE_DEFINITIONS.find((b) => b.id === badgeId)
                    if (!def) return null
                    return (
                      <div key={badgeId} className="flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1.5 text-xs font-medium" title={def.description}>
                        <span>{def.icon}</span> {def.label}
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )
      })()}

      {/* Demand signal */}
      {pro && requests && (() => {
        const companyRequests = requests.filter((r) => {
          const proUser = app?.professionals?.find((p) => p.id === r.professionalId)
          return proUser?.company === pro.company && (r.status === 'requested' || r.status === 'under_review')
        }).length
        if (companyRequests === 0) return null
        return (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm">
              <TrendingUp className="h-4 w-4 shrink-0 text-amber-500" />
              <span className="text-muted-foreground">
                <strong className="text-foreground">{companyRequests} candidate{companyRequests !== 1 ? 's' : ''}</strong> {companyRequests === 1 ? 'is' : 'are'} looking for referrals at {pro.company} right now
              </span>
            </div>
          </motion.div>
        )
      })()}

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          {/* About */}
          <ProfileSection title="About" empty={!pro.bio?.trim()}>
            <ExpandableText text={pro.bio ?? ''} />
          </ProfileSection>

          {/* Skills */}
          {(pro.experience?.length ?? 0) > 0 && (
            <ProfileSection title="Experience">
              <ul className="divide-y divide-border">
                {pro.experience!.map((e, i) => (
                  <li key={i} className="py-3 first:pt-0 last:pb-0">
                    <div className="break-words text-sm font-semibold">{e.title || e.org}</div>
                    <div className="break-words text-sm text-muted-foreground">{[e.title ? e.org : '', e.period].filter(Boolean).join(' · ')}</div>
                    {e.desc && <p className="mt-1.5 break-words text-sm leading-relaxed text-muted-foreground">{e.desc}</p>}
                  </li>
                ))}
              </ul>
            </ProfileSection>
          )}

          <ProfileSection title="Skills & technologies" empty={pro.skills.length === 0}>
            <SkillChips skills={pro.skills} max={12} expandable wrap />
          </ProfileSection>

          {/* Current Openings */}
          {pro.openPositions.length > 0 && (
            <ProfileSection title="Current openings">
                <div className="space-y-2.5">
                  {pro.openPositions.map((o) => (
                    <div key={o} className="flex min-w-0 items-center gap-3 rounded-xl border border-border p-4">
                      <CompanyChip name={pro.company} className="h-9 w-9 shrink-0 rounded-lg text-xs" />
                      <div className="min-w-0">
                        <div className="break-words text-sm font-semibold">{o}</div>
                        {pro.location && <div className="truncate text-xs text-muted-foreground">{pro.location}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              </ProfileSection>
          )}

          {/* Referral Availability */}
          <ProfileSection title="Referral availability">
              <div className="flex items-center gap-3 rounded-xl border border-border p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  <Calendar className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <div className="text-sm font-medium">{pro.referralDuration}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {canTakeRequest(pro)
                      ? `${slotsLeft(pro)} of ${pro.maxPerMonth} slots remaining`
                      : 'Currently at capacity'}
                  </div>
                </div>
              </div>
          </ProfileSection>
        </div>

        {/* Right column */}
        <div className="flex min-w-0 flex-col gap-5">
          <ProfileSection title="Capacity this month">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Slots used</span>
                <span className="font-semibold">{pro.usedThisMonth} / {pro.maxPerMonth}</span>
              </div>
              <Progress value={pro.maxPerMonth > 0 ? Math.min(100, (pro.usedThisMonth / pro.maxPerMonth) * 100) : 100} className="h-2" />
              <p className="text-xs text-muted-foreground">
                {canTakeRequest(pro)
                  ? `${slotsLeft(pro)} referral slots remaining — requests are reviewed in the order received.`
                  : 'Fully booked for this month. Check back later or send a message.'}
              </p>
              <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                <Calendar className="h-4 w-4 shrink-0 text-primary" /> {replySpeed(pro.avgReplyHours) ?? 'New to DirectRefer, no reply history yet'}
              </div>
            </div>
          </ProfileSection>

          <ProfileSection title="Contact information">
              {hasAcceptedReferral && user ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                      <Phone className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Phone</div>
                      <div className="text-sm font-medium">{pro.phone}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                      <MessageSquare className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">WhatsApp</div>
                      <div className="text-sm font-medium">{pro.whatsapp}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                      <svg className="h-4 w-4 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                      </svg>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Email</div>
                      <div className="text-sm font-medium">{pro.email}</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {[
                    { icon: Phone, label: 'Phone' },
                    { icon: MessageSquare, label: 'WhatsApp' },
                    { icon: () => (
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                      </svg>
                    ), label: 'Email' },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                        <item.icon className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="flex-1">
                        <div className="text-xs text-muted-foreground">{item.label}</div>
                        <div className="text-sm font-medium text-muted-foreground">••••••••</div>
                      </div>
                      <svg className="h-4 w-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </div>
                  ))}
                  <p className="text-xs text-muted-foreground">Accept a referral request to unlock contact details.</p>
                </div>
              )}
          </ProfileSection>
        </div>
      </div>
    </ProfilePage>
  )
}
