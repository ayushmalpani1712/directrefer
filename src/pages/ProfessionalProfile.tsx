import { ListingNotice } from '@/components/profile/ListingNotice'
import { useBusy } from '@/hooks/useBusy'
import { profileSavedToast } from '@/lib/profileToast'
import { WritingAssist } from '@/components/WritingAssist'
import { useMemo, useEffect, useRef, useState, useCallback } from 'react'
import { fetchOpenToFreshers, saveOpenToFreshers, saveShowOnFind } from '@/lib/profileSettings'
import { parseYearsInput } from '@/lib/yearsInput'
import { ExperienceTab } from '@/components/profile/ExperienceTab'
import type { ExperienceEntry } from '@/lib/proExperience'
import { profileLink } from '@/lib/safeHref'
import { motion } from 'framer-motion'
import { Link } from 'react-router'
import {
  BadgeCheck, Briefcase, Check, Github, Info, Linkedin, MapPin, Pencil, Plus,
  Share2, ShieldCheck, Wrench, X, Eye,
} from 'lucide-react'
import { toast } from 'sonner'
import { OtherRoleLanguagesCard } from '@/components/profile/LanguagesCard'
import { Button, ExpandableText, IconButton } from '@/components/ds'
import { EditField, MetaItem, OwnerColumns, ProfileBadge, ProfileEditor, ProfileFacts, ProfileHero, ProfilePage, ProfileSection, ProfileStats, ToggleRow, editInputClass, yearsLabel } from '@/components/profile/ProfileShell'

import { Slider } from '@/components/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { CompanyChip, GAvatar } from '@/components/ui-kit'
import { mergeSkills } from '@/lib/skills'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ShareSheet } from '@/components/ShareSheet'
import { useApp } from '@/context/AppContext'
import { receivedCounts } from '@/lib/referralCounts'
import { useToggleSave } from '@/hooks/useToggleSave'
import { useCapabilities } from '@/hooks/useCapabilities'
import { useAuth } from '@/context/AuthContext'
import { ProfileImportButton } from '@/components/ProfileImportButton'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { usePageLoading } from '@/hooks/usePageLoading'
import { useProfileDraft, draftDiffers } from '@/hooks/useProfileDraft'
import { type Professional, profileUrl } from '@/data/constants'
import { supabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { ProfileSkeleton } from '@/components/ui/skeleton'
import { TrustScoreHistory } from '@/components/TrustScoreHistory'
import { HIDDEN } from '@/config/features'
import { REFERRAL_NEEDS, REFERRAL_NEED_LABEL, type ReferralNeed } from '@/lib/referralNeeds'
import { CompanyPicker } from '@/components/CompanyPicker'
import { domainFromEmail } from '@/lib/companyLookup'
import { referralNeedsSupported } from '@/lib/db'

export default function ProfessionalProfile() {
  const { professionals, updateProfessional, student, toggleProfessionalOpenForReferrals, ownProfileLoaded, requests, requestsLoaded } = useApp()
  const saving = useBusy()
  const { user } = useAuth()
  const { role: viewRole } = useCapabilities()
  const { loaded: ownProfileReady } = useOnboardingData()
  const loading = usePageLoading(450)
  const fallback: Professional = {
    id: user?.id ?? '',
    name: student.name || (user?.email?.split('@')[0] ?? 'User'),
    designation: '',
    company: '',
    industry: '',
    location: '',
    yearsExp: 0,
    skills: [],
    responseRate: null,
    avgReplyHours: null,
    referralsCompleted: 0,
    rating: null,
    reviews: 0,
    verified: false,
    openForReferrals: false,
    isOpenToWork: false,
    maxPerMonth: 5,
    usedThisMonth: 0,
    successRate: null,
    followers: 0,
    joinedDaysAgo: 0,
    activityScore: 0,
    referralPolicy: '',
    openPositions: [],
    bio: '',
    badges: [],
    gradient: ' ',
    phone: '',
    whatsapp: '',
    email: user?.email ?? '',
    hiringTimeline: [],
    referralDuration: '',
    linkedinUrl: '',
    githubUrl: '',
  }

  const ME = professionals.find((p) => p.id === user?.id) ?? fallback
  const approved = viewRole !== 'individual' || (ME.company.trim() !== '' && ME.designation.trim() !== '')

  const [open, setOpen] = useState(ME.openForReferrals)
  const [capacity, setCapacity] = useState(ME.maxPerMonth)
  const [editingHeader, setEditingHeader] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [profileTab, setProfileTab] = useState('about')
  const [editingAbout, setEditingAbout] = useState(false)
  const [bio, setBio] = useState(ME.bio)
  const [referralPolicy, setReferralPolicy] = useState(ME.referralPolicy)
  const [needs, setNeeds] = useState<ReferralNeed[]>(ME.referralNeeds ?? [])
  const [needsReady, setNeedsReady] = useState(false)
  const needsKey = (ME.referralNeeds ?? []).join(',')
  useEffect(() => { setNeeds(needsKey ? needsKey.split(',') as ReferralNeed[] : []) }, [needsKey])
  useEffect(() => { let on = true; void referralNeedsSupported().then((ok) => { if (on) setNeedsReady(ok) }); return () => { on = false } }, [])
  const toggleNeed = (need: ReferralNeed) => {
    const next = REFERRAL_NEEDS.filter((n) => (n === need ? !needs.includes(n) : needs.includes(n)))
    const before = needs
    setNeeds(next)
    void updateProfessional(ME.id, { referralNeeds: next }).then((ok) => {
      if (ok) toast.success('Saved')
      else setNeeds(before)
    }).catch(() => setNeeds(before))
  }
  const [editName, setEditName] = useState(ME.name)
  const [editDesignation, setEditDesignation] = useState(ME.designation)
  const [editCompany, setEditCompany] = useState(ME.company)
  const [editCompanyDomain, setEditCompanyDomain] = useState<string | null | undefined>(undefined)
  const [editLocation, setEditLocation] = useState(ME.location)
  const [editIndustry, setEditIndustry] = useState(ME.industry)
  const [editCollege, setEditCollege] = useState(ME.college ?? '')
  const [editYears, setEditYears] = useState(ME.yearsExp > 0 ? String(ME.yearsExp) : '')
  const [experienceReady, setExperienceReady] = useState(false)
  useEffect(() => {
    let live = true
    void import('@/lib/db').then(({ professionalExperienceSupported }) => professionalExperienceSupported()).then((ok) => { if (live) setExperienceReady(ok) }).catch(() => undefined)
    return () => { live = false }
  }, [])
  const saveExperience = (next: ExperienceEntry[], done: string) => {
    void updateProfessional(ME.id, { experience: next }).then((ok) => { if (ok) toast.success(done) })
  }
  const [linkedinUrl, setLinkedinUrl] = useState(ME.linkedinUrl)
  const [githubUrl, setGithubUrl] = useState(ME.githubUrl)
  const [newPosition, setNewPosition] = useState('')
  const [showPositionInput, setShowPositionInput] = useState(false)
  const [newSkill, setNewSkill] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; type: 'skill' | 'position' | 'link'; value: string }>({ open: false, type: 'skill', value: '' })
  const [editingPosition, setEditingPosition] = useState<string | null>(null)
  const [editingPositionValue, setEditingPositionValue] = useState('')
  const capacityRef = useRef(ME.maxPerMonth)
  const editorRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (editingHeader) editorRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [editingHeader])

  const draftFields = useMemo(() => ({
    name: editName, designation: editDesignation, company: editCompany,
    location: editLocation, industry: editIndustry, linkedin: linkedinUrl, github: githubUrl,
  }), [editCompany, editDesignation, editIndustry, editLocation, editName, githubUrl, linkedinUrl])
  const { loadDraft, markSaved, clearDraft } = useProfileDraft(user?.id, draftFields, editingHeader)

  const draftCheckedRef = useRef(false)
  const draftReady = ME !== fallback
  useEffect(() => {
    if (!user?.id || !draftReady || draftCheckedRef.current || editingHeader) return
    draftCheckedRef.current = true
    const savedFields: Record<string, unknown> = { name: ME.name, designation: ME.designation, company: ME.company, location: ME.location, industry: ME.industry, linkedin: ME.linkedinUrl, github: ME.githubUrl }
    loadDraft().then((draft) => {
      if (draft && typeof draft === 'object' && !draftDiffers(draft, savedFields)) { void clearDraft(); return }
      if (draft && typeof draft === 'object') {
        if (draft.name) setEditName(String(draft.name))
        if (draft.designation) setEditDesignation(String(draft.designation))
        if (draft.company) setEditCompany(String(draft.company))
        if (draft.location) setEditLocation(String(draft.location))
        if (draft.industry) setEditIndustry(String(draft.industry))
        if (draft.linkedin) setLinkedinUrl(String(draft.linkedin))
        if (draft.github) setGithubUrl(String(draft.github))
        setEditingHeader(true)
      }
    })
  }, [user?.id, draftReady])
  const [showOnFind, setShowOnFind] = useState(true)
  const openSave = useToggleSave(async (v) => {
    const ok = await toggleProfessionalOpenForReferrals(v)
    if (ok && v && !showOnFind && user?.id && await saveShowOnFind(user.id, true)) setShowOnFind(true)
    return ok
  }, setOpen)
  const findSave = useToggleSave(async (v) => (user?.id ? saveShowOnFind(user.id, v) : false), setShowOnFind)
  const [freshers, setFreshers] = useState<boolean | null>(null)
  useEffect(() => {
    let live = true
    if (!user?.id) return
    fetchOpenToFreshers(user.id).then((v) => { if (live) setFreshers(v) }).catch(() => undefined)
    return () => { live = false }
  }, [user?.id])
  const freshersSave = useToggleSave(async (v) => (user?.id ? saveOpenToFreshers(user.id, v) : false), setFreshers)

  const saveProfileSnapshot = useCallback(async (snapshot: Record<string, unknown>) => {
    if (!user?.id) return
    try {
      const { error } = await supabase.from('profile_history').insert({
        user_id: user.id,
        snapshot,
      })
      if (error) {
        const historyKey = `dr_profile_history_${user.id}`
        const raw = localStorage.getItem(historyKey)
        const existing: { snapshot: Record<string, unknown>; created_at: string }[] = raw ? JSON.parse(raw) : []
        const entry = { snapshot, created_at: new Date().toISOString() }
        const next = [entry, ...existing].slice(0, 20)
        localStorage.setItem(historyKey, JSON.stringify(next))
      }
    } catch {
      const historyKey = `dr_profile_history_${user.id}`
      const raw = localStorage.getItem(historyKey)
      const existing: { snapshot: Record<string, unknown>; created_at: string }[] = raw ? JSON.parse(raw) : []
      const entry = { snapshot, created_at: new Date().toISOString() }
      const next = [entry, ...existing].slice(0, 20)
      localStorage.setItem(historyKey, JSON.stringify(next))
    }
  }, [user?.id])

  // Load banner theme and visibility from DB on mount
  useEffect(() => {
    if (!user?.id) return
    supabase.from('profiles_professional').select('show_on_find').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => setShowOnFind(data?.show_on_find ?? true))
  }, [user?.id])

  // Sync local state when ME changes (DB data loads)
  useEffect(() => {
    setOpen((prev) => prev === ME.openForReferrals ? prev : ME.openForReferrals)
    setCapacity((prev) => prev === ME.maxPerMonth ? prev : ME.maxPerMonth)
    setBio((prev) => prev === ME.bio ? prev : ME.bio)
    setReferralPolicy((prev) => prev === ME.referralPolicy ? prev : ME.referralPolicy)
    setEditName((prev) => prev === ME.name ? prev : ME.name)
    setEditDesignation((prev) => prev === ME.designation ? prev : ME.designation)
    setEditCompany((prev) => prev === ME.company ? prev : ME.company)
    setEditLocation((prev) => prev === ME.location ? prev : ME.location)
    setEditIndustry((prev) => prev === ME.industry ? prev : ME.industry)
    setEditCollege((prev) => prev === (ME.college ?? '') ? prev : (ME.college ?? ''))
    setLinkedinUrl((prev) => prev === ME.linkedinUrl ? prev : ME.linkedinUrl)
    setGithubUrl((prev) => prev === ME.githubUrl ? prev : ME.githubUrl)
    capacityRef.current = ME.maxPerMonth
  }, [ME.openForReferrals, ME.maxPerMonth, ME.bio, ME.referralPolicy, ME.name, ME.designation, ME.company, ME.location, ME.industry, ME.college, ME.linkedinUrl, ME.githubUrl])

  if (loading) {
    return (
      <ProfileSkeleton />
    )
  }

  const p = ME

  const startHeaderEdit = () => {
    setEditName(ME.name); setEditDesignation(ME.designation); setEditCompany(ME.company); setEditLocation(ME.location)
    setEditIndustry(ME.industry); setEditCollege(ME.college ?? ''); setLinkedinUrl(ME.linkedinUrl); setGithubUrl(ME.githubUrl)
    setEditYears(ME.yearsExp > 0 ? String(ME.yearsExp) : '')
    setEditingHeader(true)
  }
  const cancelHeaderEdit = () => {
    setEditName(ME.name); setEditDesignation(ME.designation); setEditCompany(ME.company); setEditLocation(ME.location)
    setEditIndustry(ME.industry); setEditCollege(ME.college ?? ''); setLinkedinUrl(ME.linkedinUrl); setGithubUrl(ME.githubUrl)
    setEditYears(ME.yearsExp > 0 ? String(ME.yearsExp) : '')
    setEditingHeader(false)
    clearDraft()
  }
  const saveHeader = async () => {
    const yearsExp = parseYearsInput(editYears)
    if (yearsExp === null) { toast.error('Years of experience must be a whole number from 0 to 60.'); return }
    const fields = { name: editName, designation: editDesignation, company: editCompany, ...(editCompanyDomain !== undefined ? { companyDomain: editCompanyDomain } : {}), location: editLocation, industry: editIndustry, college: editCollege.trim(), linkedinUrl, githubUrl, yearsExp }
    const ok = await updateProfessional(ME.id, fields)
    if (!ok) return
    await saveProfileSnapshot(fields)
    setEditingHeader(false)
    markSaved()
    profileSavedToast('Profile saved')
  }
  const years = yearsLabel(p.yearsExp)
  const slotsLeft = Math.max(0, p.maxPerMonth - p.usedThisMonth)
  const linkedinHref = profileLink(p.linkedinUrl, 'linkedin') ?? ''
  const githubHref = profileLink(p.githubUrl, 'github') ?? ''
  const profileTabs = [
    { value: 'about', label: 'About' },
    ...(experienceReady ? [{ value: 'experience', label: 'Experience' }] : []),
    { value: 'referrals', label: 'Referral settings' },
  ]
  const policyClean = referralPolicy === (p.referralPolicy ?? '')
  const notSet = <span className="font-normal text-muted-foreground">Not added</span>
  const glance = [
    { label: 'Company', value: p.company || notSet },
    { label: 'Job title', value: p.designation || notSet },
    { label: 'Department', value: p.industry || notSet },
    { label: 'Experience', value: p.yearsExp > 0 ? `${p.yearsExp} year${p.yearsExp === 1 ? '' : 's'}` : notSet },
    { label: 'Location', value: p.location || notSet },
    { label: 'College', value: p.college || notSet },
  ]
  const addSkills = () => {
    if (!newSkill.trim()) return
    const next = mergeSkills(p.skills, newSkill)
    const added = next.length - p.skills.length
    setNewSkill('')
    if (added === 0) { toast.success('Already in your skills'); return }
    void updateProfessional(ME.id, { skills: next }).then((ok) => { if (ok) toast.success(added > 1 ? `${added} skills added` : 'Skill added') })
  }

  return (
    <ProfilePage>
      {sharing && user?.id && (
        <ShareSheet open onOpenChange={setSharing} kind="profile" path={profileUrl('professional', user.id, p.slug)} title="Share your profile" label="Your profile" text={`Ask ${p.name} for a referral on DirectRefer`} />
      )}
      {approved ? (
        <ListingNotice company={ME.company} designation={ME.designation} ready={ownProfileLoaded && !editingHeader} />
      ) : ownProfileLoaded && !editingHeader && !ME.company && !ME.designation && (
        <p role="note" className="rounded-2xl border border-[hsl(var(--surface-border))] bg-muted/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">My Work is optional.</span>{' '}
          Leave it empty if you are a student or not working yet. Fill it in when you have a job and may want to refer people later.
        </p>
      )}

      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        <ProfileHero
          avatar={<GAvatar name={p.name} userId={user?.id} className="size-16 text-lg sm:size-[72px] sm:text-xl" />}
          title={<span className="inline-flex max-w-full flex-wrap items-center gap-2"><span className="break-words">{p.name}</span>{p.verified && <BadgeCheck className="h-5 w-5 shrink-0 text-primary" aria-label="Work email verified" />}</span>}
          subtitle={(p.designation || p.company) ? <>
            {p.designation && <span className="break-words">{p.designation}</span>}
            {p.designation && p.company && <span>at</span>}
            {p.company && <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground"><CompanyChip name={p.company} logoUrl={p.companyLogoUrl} className="h-5 w-5 shrink-0 text-[8px]" /><span className="truncate">{p.company}</span></span>}
          </> : undefined}
          meta={p.location ? <MetaItem icon={<MapPin />}>{p.location}</MetaItem> : undefined}
          badges={<>{approved && <ProfileBadge tone={open ? 'success' : 'muted'}><span className={cn('h-1.5 w-1.5 rounded-full', open ? 'bg-success' : 'bg-muted-foreground/60')} aria-hidden />{open ? 'Open to referrals' : 'Referrals paused'}</ProfileBadge>}{years && <ProfileBadge><Briefcase aria-hidden /> {years}</ProfileBadge>}</>}
          actions={!editingHeader ? <>
            <Button size="sm" variant="secondary" onClick={startHeaderEdit}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit profile
            </Button>
            <ProfileImportButton role="professional" loaded={ownProfileReady} />
            <IconButton label="Share profile" variant="ghost" size="sm" className="h-9 w-9 rounded-full p-0 text-muted-foreground" onClick={() => setSharing(true)}>
              <Share2 className="h-4 w-4" />
            </IconButton>
          </> : undefined}
        />
      </motion.div>

      {editingHeader && (
        <div ref={editorRef} className="scroll-mt-24">
        <ProfileEditor>
              <div className="grid gap-3 sm:grid-cols-2">
                <EditField label="Full name"><input className={editInputClass} placeholder="Your full name" value={editName} onChange={(e) => setEditName(e.target.value)} /></EditField>
                <EditField label="Job title"><input className={editInputClass} placeholder="Professional title" value={editDesignation} onChange={(e) => setEditDesignation(e.target.value)} /></EditField>
                <EditField label="Company"><CompanyPicker inputClassName={editInputClass} placeholder="Company" value={{ name: editCompany, domain: editCompanyDomain === undefined ? ME.companyDomain ?? null : editCompanyDomain }} onChange={(next) => { setEditCompany(next.name); setEditCompanyDomain(next.domain) }} emailDomain={domainFromEmail(user?.email)} /></EditField>
                <EditField label="Location"><input className={editInputClass} placeholder="e.g. Pune, India" value={editLocation} onChange={(e) => setEditLocation(e.target.value)} /></EditField>
                <EditField label="Department or function"><input className={editInputClass} placeholder="e.g. Engineering, Product, Design" value={editIndustry} onChange={(e) => setEditIndustry(e.target.value)} /></EditField>
                <EditField label="Years of experience"><input className={editInputClass} inputMode="numeric" placeholder="e.g. 5" value={editYears} onChange={(e) => setEditYears(e.target.value)} /></EditField>
                <EditField label="College"><input className={editInputClass} placeholder="College" value={editCollege} onChange={(e) => setEditCollege(e.target.value)} /></EditField>
                <EditField label="LinkedIn"><input className={editInputClass} placeholder="linkedin.com/in/yourname" value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} /></EditField>
                <EditField label="GitHub"><input className={editInputClass} placeholder="github.com/yourname" value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} /></EditField>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={cancelHeaderEdit}><X className="mr-1.5 h-3.5 w-3.5" /> Cancel</Button>
                <Button size="sm" loading={saving.busyKey === 'header'} onClick={() => saving.run(saveHeader, 'header')}><Check className="mr-1.5 h-4 w-4" /> Save</Button>
              </div>
        </ProfileEditor>
        </div>
      )}

      {approved && (
        <ProfileStats
          items={[
            { label: 'Referred', value: requestsLoaded ? receivedCounts(requests, user?.id).referred : <span className="text-muted-foreground">—</span>, hint: 'All time' },
            { label: 'Slots this month', value: <>{p.usedThisMonth}<span className="text-sm text-muted-foreground">/{p.maxPerMonth}</span></>, hint: `${slotsLeft} left` },
          ]}
        />
      )}

      <OwnerColumns
        railLabel="Your details, languages and links"
        stickyRail={false}
        railAfter={user?.id && !HIDDEN.trustHistory ? <TrustScoreHistory userId={user.id} /> : undefined}
        main={<>
          <Tabs id="profile-tabs" value={profileTab} onValueChange={setProfileTab} className="w-full scroll-mt-24">
            <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-[hsl(var(--surface-border))] bg-transparent px-3 pt-2 [-ms-overflow-style:none] [scrollbar-width:none] sm:px-4 [&::-webkit-scrollbar]:hidden">
              {profileTabs.map(({ value, label }) => (
                <TabsTrigger key={value} value={value} className="-mb-px h-11 flex-none shrink-0 whitespace-nowrap rounded-none border-0 border-b-2 border-transparent px-3 py-0 dark:data-[state=active]:border-primary dark:data-[state=active]:bg-transparent text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none sm:text-sm">{label}</TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="about" className="mt-0">
          <ProfileSection
            title="About"
            icon={<Info className="h-4 w-4 text-primary" />}
            action={!editingAbout && <Button variant="ghost" size="sm" className="h-8 text-primary" aria-label="Edit about" onClick={() => { setBio(ME.bio); setEditingAbout(true) }}><Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit</Button>}
          >
            {editingAbout ? (
              <div className="space-y-3">
                <Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={4} aria-label="About you" placeholder="What you do, and who you can help." className="resize-none text-sm leading-relaxed" />
                <div className="flex justify-end"><WritingAssist value={bio} onApply={setBio} /></div>
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => { setBio(ME.bio); setEditingAbout(false) }}><X className="mr-1 h-3.5 w-3.5" /> Cancel</Button>
                  <Button size="sm" loading={saving.busyKey === 'about'} onClick={() => saving.run(async () => { const ok = await updateProfessional(ME.id, { bio }); if (!ok) return; await saveProfileSnapshot({ bio }); setEditingAbout(false); toast.success('About section saved') }, 'about')}><Check className="mr-1 h-3.5 w-3.5" /> Save</Button>
                </div>
              </div>
            ) : p.bio?.trim() ? (
              <ExpandableText text={p.bio} />
            ) : (
              <button type="button" onClick={() => { setBio(ME.bio); setEditingAbout(true) }} className="text-left text-sm text-muted-foreground hover:text-foreground">
                Add a short bio so job seekers know who they're asking. <span className="text-primary">Write one</span>
              </button>
            )}
          </ProfileSection>

          <ProfileSection title="Skills" icon={<Wrench className="h-4 w-4 text-primary" />}>
            {p.skills.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {p.skills.map((s) => (
                  <li key={s} className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-muted py-1 pl-3 pr-1.5 text-xs font-medium text-muted-foreground">
                    <span className="break-words">{s}</span>
                    <button type="button" aria-label={`Remove ${s}`} className="tap-target relative inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-foreground/10 hover:text-foreground" onClick={() => setDeleteConfirm({ open: true, type: 'skill', value: s })}>
                      <X className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No skills yet. People are matched to you by skills.</p>
            )}
            <form className="mt-4 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); addSkills() }}>
              <input
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                placeholder="Type a skill, or several with commas"
                aria-label="Add skills. Separate several with commas."
                className={cn(editInputClass, 'sm:max-w-xs')}
              />
              <Button type="submit" size="sm" variant="secondary" className="h-10 shrink-0" disabled={!newSkill.trim()}><Plus className="mr-1 h-3.5 w-3.5" /> Add</Button>
            </form>
          </ProfileSection>
            </TabsContent>
            {experienceReady && (
              <TabsContent value="experience" className="mt-0">
            <ExperienceTab
              experience={p.experience ?? []}
              onAdd={(e) => saveExperience([...(p.experience ?? []), e], 'Experience added')}
              onEdit={(i, e) => saveExperience((p.experience ?? []).map((x, j) => (j === i ? e : x)), 'Experience updated')}
              onDelete={(i) => saveExperience((p.experience ?? []).filter((_, j) => j !== i), 'Experience removed')}
            />
              </TabsContent>
            )}
            <TabsContent value="referrals" className="mt-0">
          <ProfileSection title="Referral settings" icon={<ShieldCheck className="h-4 w-4 text-primary" />}>
            <div className="space-y-6">
              {!approved && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[hsl(var(--surface-border))] bg-muted/40 px-4 py-3">
                  <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-muted-foreground">
                    <span className="font-medium text-foreground">Nobody can find you or send you requests yet.</span>{' '}
                    Add your company and job title above, then switch on Open to referrals. No work email or document is needed.
                  </p>
                </div>
              )}
              <div className="divide-y divide-border">
                <ToggleRow
                  id="pro-open-referrals"
                  title="Open to referrals"
                  description={open ? 'People can send you referral requests.' : 'Paused. Nobody can send you a new request.'}
                  checked={approved && open}
                  onChange={openSave.run}
                  state={openSave.state}
                  locked={approved ? undefined : 'Add your company and job title first.'}
                />
                <ToggleRow
                  id="pro-show-find"
                  title="Show in search results"
                  description={showOnFind ? 'People can find and contact you.' : 'Hidden. New people cannot find you or send you requests.'}
                  checked={approved && showOnFind}
                  onChange={findSave.run}
                  state={findSave.state}
                  locked={approved ? undefined : 'Add your company and job title first.'}
                />
                {freshers !== null && (
                  <ToggleRow
                    id="pro-open-freshers"
                    title="Open to freshers"
                    description={freshers ? 'Your card says you refer people at the start of their career.' : 'Switch on if you will consider students and recent graduates.'}
                    checked={approved && freshers}
                    onChange={freshersSave.run}
                    state={freshersSave.state}
                    locked={approved ? undefined : 'Add your company and job title first.'}
                  />
                )}
              </div>
              {approved && <div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Most referrals you take in a month</span>
                  <span className="font-mono font-semibold tabular-nums text-primary">{capacity}</span>
                </div>
                <Slider value={[capacity]} min={1} max={20} step={1} aria-label="Most referrals in a month" onValueChange={([v]) => { setCapacity(v); capacityRef.current = v }} className="mt-3" onValueCommit={() => { const v = capacityRef.current; void updateProfessional(ME.id, { maxPerMonth: v }).then((ok) => { if (ok) toast.success(`Capacity set to ${v}/month`) }) }} />
                <p className="mt-2 text-xs text-muted-foreground">{p.usedThisMonth} used this month, {slotsLeft} left.</p>
              </div>}
              {needsReady && (
                <div className="space-y-2">
                  <div className="text-sm font-medium">What you need from people</div>
                  <p className="text-xs text-muted-foreground">Tick what you need to refer someone. They cannot send a request without it. A resume is always sent.</p>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="What you need from people">
                    {REFERRAL_NEEDS.map((n) => {
                      const on = needs.includes(n)
                      return (
                        <button
                          key={n}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleNeed(n)}
                          className={cn(
                            'inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 text-[13px] font-medium transition-colors',
                            on ? 'border-primary bg-primary/[0.08] text-primary' : 'border-border text-muted-foreground hover:border-foreground/25 hover:text-foreground',
                          )}
                        >
                          {on && <Check className="h-3.5 w-3.5" aria-hidden />} {REFERRAL_NEED_LABEL[n]}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <label htmlFor="referral-policy" className="text-sm font-medium">Anything else they should know</label>
                <p className="text-xs text-muted-foreground">People read this before they send you a request.</p>
                <Textarea id="referral-policy" aria-label="Referral policy" value={referralPolicy} onChange={(e) => setReferralPolicy(e.target.value)} rows={3} placeholder="For example: send your resume and the job link." className="resize-none" />
                <div className="flex justify-end">
                  <Button size="sm" variant="secondary" disabled={policyClean} loading={saving.busyKey === 'policy'} onClick={() => saving.run(async () => { const ok = await updateProfessional(ME.id, { referralPolicy }); if (ok) toast.success('Policy saved') }, 'policy')}><Check className="mr-1 h-3.5 w-3.5" /> {policyClean ? 'Saved' : 'Save policy'}</Button>
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-sm font-medium">Roles you can refer for</div>
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {p.openPositions.map((o) => (
                    <li key={o} className="flex min-h-11 items-center justify-between gap-2 px-3 py-1.5">
                      {editingPosition === o ? (
                        <div className="flex w-full items-center gap-2">
                          <input
                            value={editingPositionValue}
                            onChange={(e) => setEditingPositionValue(e.target.value)}
                            placeholder="Position title"
                            aria-label="Position title"
                            className={editInputClass}
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && editingPositionValue.trim()) {
                                const updated = p.openPositions.map((pos) => pos === o ? editingPositionValue.trim() : pos)
                                setEditingPosition(null)
                                setEditingPositionValue('')
                                void updateProfessional(ME.id, { openPositions: updated }).then((ok) => { if (ok) toast.success('Position updated') })
                              }
                              if (e.key === 'Escape') {
                                setEditingPosition(null)
                                setEditingPositionValue('')
                              }
                            }}
                          />
                          <Button size="sm" className="h-9 text-xs" disabled={!editingPositionValue.trim()} onClick={() => { const updated = p.openPositions.map((pos) => pos === o ? editingPositionValue.trim() : pos); setEditingPosition(null); setEditingPositionValue(''); void updateProfessional(ME.id, { openPositions: updated }).then((ok) => { if (ok) toast.success('Position updated') }) }}>Save</Button>
                          <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={() => { setEditingPosition(null); setEditingPositionValue('') }}>Cancel</Button>
                        </div>
                      ) : (
                        <>
                          <span className="min-w-0 break-words text-sm">{o}</span>
                          <span className="flex shrink-0 items-center">
                            <IconButton label={`Rename ${o}`} variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground" onClick={() => { setEditingPosition(o); setEditingPositionValue(o) }}><Pencil className="h-3.5 w-3.5" /></IconButton>
                            <IconButton label={`Remove ${o}`} variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground" onClick={() => setDeleteConfirm({ open: true, type: 'position', value: o })}><X className="h-3.5 w-3.5" /></IconButton>
                          </span>
                        </>
                      )}
                    </li>
                  ))}
                  <li className="px-3 py-1.5">
                    {showPositionInput ? (
                      <div className="flex items-center gap-2">
                        <input
                          value={newPosition}
                          onChange={(e) => setNewPosition(e.target.value)}
                          placeholder="Position title"
                          aria-label="New position title"
                          className={editInputClass}
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newPosition.trim()) {
                              const updated = p.openPositions.some((x) => x.toLowerCase() === newPosition.trim().toLowerCase()) ? p.openPositions : [...p.openPositions, newPosition.trim()]
                              setNewPosition('')
                              setShowPositionInput(false)
                              if (updated === p.openPositions) toast.success('Already in your roles'); else void updateProfessional(ME.id, { openPositions: updated }).then((ok) => { if (ok) toast.success('Role added') })
                            }
                            if (e.key === 'Escape') {
                              setNewPosition('')
                              setShowPositionInput(false)
                            }
                          }}
                        />
                        <Button size="sm" className="h-9 text-xs" disabled={!newPosition.trim()} onClick={() => { const updated = p.openPositions.some((x) => x.toLowerCase() === newPosition.trim().toLowerCase()) ? p.openPositions : [...p.openPositions, newPosition.trim()]; setNewPosition(''); setShowPositionInput(false); if (updated === p.openPositions) toast.success('Already in your roles'); else void updateProfessional(ME.id, { openPositions: updated }).then((ok) => { if (ok) toast.success('Role added') }) }}>Add</Button>
                        <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={() => { setNewPosition(''); setShowPositionInput(false) }}>Cancel</Button>
                      </div>
                    ) : (
                      <button type="button" className="tap-target flex min-h-8 items-center gap-1.5 text-sm font-medium text-primary hover:underline" onClick={() => setShowPositionInput(true)}><Plus className="h-3.5 w-3.5" /> Add a role</button>
                    )}
                  </li>
                </ul>
              </div>
            </div>
          </ProfileSection>
            </TabsContent>
          </Tabs>

        </>}
        rail={<>
          <ProfileSection title="At a glance" action={!editingHeader && <Button variant="ghost" size="sm" className="h-8 text-primary" aria-label="Edit your details" onClick={startHeaderEdit}><Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit</Button>}>
            <ProfileFacts items={glance} />
          </ProfileSection>

          <OtherRoleLanguagesCard role="professional" userId={user?.id} />

          <ProfileSection title="Links" action={!editingHeader && <Button variant="ghost" size="sm" className="h-8 text-primary" aria-label="Edit links" onClick={startHeaderEdit}><Pencil className="h-3.5 w-3.5" /></Button>}>
            <ul className="space-y-2 text-sm">
              <li className="flex items-center justify-between gap-2">
                {linkedinHref
                  ? <><a href={linkedinHref} target="_blank" rel="noopener noreferrer" className="tap-target inline-flex items-center gap-2 text-foreground hover:text-primary"><Linkedin className="h-4 w-4 text-[#0A66C2]" /> LinkedIn</a><button type="button" aria-label="Remove LinkedIn link" className="tap-target rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive" onClick={() => setDeleteConfirm({ open: true, type: 'link', value: 'LinkedIn' })}><X className="h-3.5 w-3.5" /></button></>
                  : <button type="button" onClick={startHeaderEdit} className="tap-target inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"><Linkedin className="h-4 w-4" /> Add LinkedIn</button>}
              </li>
              <li className="flex items-center justify-between gap-2">
                {githubHref
                  ? <><a href={githubHref} target="_blank" rel="noopener noreferrer" className="tap-target inline-flex items-center gap-2 text-foreground hover:text-primary"><Github className="h-4 w-4" /> GitHub</a><button type="button" aria-label="Remove GitHub link" className="tap-target rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive" onClick={() => setDeleteConfirm({ open: true, type: 'link', value: 'GitHub' })}><X className="h-3.5 w-3.5" /></button></>
                  : <button type="button" onClick={startHeaderEdit} className="tap-target inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"><Github className="h-4 w-4" /> Add GitHub</button>}
              </li>
              {user?.id && (
                <li>
                  <Link to={profileUrl('professional', user.id, p.slug)} className="tap-target inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"><Eye className="h-4 w-4" /> See your public profile</Link>
                </li>
              )}
            </ul>
          </ProfileSection>
        </>}
      />

      <ConfirmDialog
        open={deleteConfirm.open}
        onOpenChange={(open) => setDeleteConfirm((prev) => ({ ...prev, open }))}
        title={`Remove ${deleteConfirm.type === 'skill' ? 'skill' : deleteConfirm.type === 'link' ? 'link' : 'position'}?`}
        description={deleteConfirm.type === 'link' ? `This will remove your ${deleteConfirm.value} link from your profile.` : `This will remove "${deleteConfirm.value}" from your ${deleteConfirm.type === 'skill' ? 'skills' : 'available positions'}.`}
        confirmLabel="Remove"
        onConfirm={() => {
          if (deleteConfirm.type === 'skill') {
            void updateProfessional(ME.id, { skills: p.skills.filter((s) => s !== deleteConfirm.value) }).then((ok) => { if (ok) toast.success('Skill removed') })
          } else if (deleteConfirm.type === 'link') {
            const patch = deleteConfirm.value === 'GitHub' ? { githubUrl: '' } : { linkedinUrl: '' }
            if ('githubUrl' in patch) setGithubUrl(''); else setLinkedinUrl('')
            void updateProfessional(ME.id, patch).then((ok) => { if (ok) toast.success('Link removed') })
          } else {
            void updateProfessional(ME.id, { openPositions: p.openPositions.filter((o) => o !== deleteConfirm.value) }).then((ok) => { if (ok) toast.success('Position removed') })
          }
          setDeleteConfirm({ open: false, type: 'skill', value: '' })
        }}
      />
    </ProfilePage>
  )
}
