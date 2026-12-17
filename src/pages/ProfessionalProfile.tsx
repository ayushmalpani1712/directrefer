import { profileSavedToast } from '@/lib/profileToast'
import { WritingAssist } from '@/components/WritingAssist'
import { useMemo, useEffect, useRef, useState, useCallback } from 'react'
import { saveShowOnFind } from '@/lib/profileSettings'
import { parseYearsInput } from '@/lib/yearsInput'
import { ExperienceTab } from '@/components/profile/ExperienceTab'
import type { ExperienceEntry } from '@/lib/proExperience'
import { profileLink } from '@/lib/safeHref'
import { motion } from 'framer-motion'
import { Link } from 'react-router'
import {
  BadgeCheck, Briefcase, Building2, Check, Clock, Github, GraduationCap, History, Info, Linkedin, MapPin, Pencil, Plus,
  ShieldCheck, Wrench, X, Eye, EyeOff,
} from 'lucide-react'
import { toast } from 'sonner'
import { OtherRoleLanguagesCard } from '@/components/profile/LanguagesCard'
import { ProgressiveChips } from '@/components/ProgressiveChips'
import { Button } from '@/components/ui/button'
import { ExpandableText, StatGrid, StatTile } from '@/components/ds'
import { EditField, MetaItem, OwnerColumns, ProfileSection, SettingRow, editInputClass, yearsLabel } from '@/components/profile/ProfileShell'

import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Chip, CompanyChip, GAvatar } from '@/components/ui-kit'
import { mergeSkills } from '@/lib/skills'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { ProfileImportButton } from '@/components/ProfileImportButton'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { usePageLoading } from '@/hooks/usePageLoading'
import { useProfileDraft, draftDiffers } from '@/hooks/useProfileDraft'
import { type Professional, profileUrl } from '@/data/constants'
import { supabase } from '@/lib/supabase'
import { cn, getBannerStyle, getProfileTheme } from '@/lib/utils'
import { ProfileSkeleton } from '@/components/ui/skeleton'
import { TrustScoreHistory } from '@/components/TrustScoreHistory'
import { HIDDEN } from '@/config/features'

export default function ProfessionalProfile() {
  const { professionals, updateProfessional, student, toggleProfessionalOpenForReferrals, toggleProfessionalOpenToWork } = useApp()
  const { user } = useAuth()
  const { loaded: ownProfileReady } = useOnboardingData()
  const loading = usePageLoading(450)
  const fallback: Professional = {
    id: user?.id ?? '',
    name: student.name || (user?.email?.split('@')[0] ?? 'User'),
    designation: 'Professional',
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
    gradient: 'from-[var(--logo)] to-[var(--logo-fallback)]',
    phone: '',
    whatsapp: '',
    email: user?.email ?? '',
    hiringTimeline: [],
    referralDuration: '',
    linkedinUrl: '',
    githubUrl: '',
  }

  const ME = professionals.find((p) => p.id === user?.id) ?? fallback

  const [open, setOpen] = useState(ME.openForReferrals)
  const [isOpenToWork, setIsOpenToWork] = useState(ME.isOpenToWork)
  const [capacity, setCapacity] = useState(ME.maxPerMonth)
  const [editingHeader, setEditingHeader] = useState(false)
  const [editingAbout, setEditingAbout] = useState(false)
  const [bio, setBio] = useState(ME.bio)
  const [referralPolicy, setReferralPolicy] = useState(ME.referralPolicy)
  const [editName, setEditName] = useState(ME.name)
  const [editDesignation, setEditDesignation] = useState(ME.designation)
  const [editCompany, setEditCompany] = useState(ME.company)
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
  const [showSkillInput, setShowSkillInput] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; type: 'skill' | 'position' | 'link'; value: string }>({ open: false, type: 'skill', value: '' })
  const [editingPosition, setEditingPosition] = useState<string | null>(null)
  const [editingPositionValue, setEditingPositionValue] = useState('')
  const capacityRef = useRef(ME.maxPerMonth)
  const [bannerTheme, setBannerTheme] = useState<string | null>(null)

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
  const [profileHistory, setProfileHistory] = useState<{ snapshot: Record<string, unknown>; created_at: string }[]>([])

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

  const loadProfileHistory = useCallback(async () => {
    if (!user?.id) return
    try {
      const { data, error } = await supabase
        .from('profile_history')
        .select('snapshot, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5)
      if (!error && data && data.length > 0) {
        setProfileHistory(data as { snapshot: Record<string, unknown>; created_at: string }[])
      } else {
        const historyKey = `dr_profile_history_${user.id}`
        const raw = localStorage.getItem(historyKey)
        if (raw) {
          const existing: { snapshot: Record<string, unknown>; created_at: string }[] = JSON.parse(raw)
          setProfileHistory(existing.slice(0, 5))
        }
      }
    } catch {
      const historyKey = `dr_profile_history_${user.id}`
      const raw = localStorage.getItem(historyKey)
      if (raw) {
        const existing: { snapshot: Record<string, unknown>; created_at: string }[] = JSON.parse(raw)
        setProfileHistory(existing.slice(0, 5))
      }
    }
  }, [user?.id])

  // Load banner theme and visibility from DB on mount
  useEffect(() => {
    if (!user?.id) return
    supabase.from('users').select('banner_theme').eq('id', user.id).single()
      .then(({ data }) => setBannerTheme(data?.banner_theme ?? null))
    supabase.from('profiles_professional').select('show_on_find').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => setShowOnFind(data?.show_on_find ?? true))
    loadProfileHistory()
  }, [user?.id, loadProfileHistory])

  // Sync local state when ME changes (DB data loads)
  useEffect(() => {
    setOpen((prev) => prev === ME.openForReferrals ? prev : ME.openForReferrals)
    setIsOpenToWork((prev) => prev === ME.isOpenToWork ? prev : ME.isOpenToWork)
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
  }, [ME.openForReferrals, ME.isOpenToWork, ME.maxPerMonth, ME.bio, ME.referralPolicy, ME.name, ME.designation, ME.company, ME.location, ME.industry, ME.college, ME.linkedinUrl, ME.githubUrl])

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
    const fields = { name: editName, designation: editDesignation, company: editCompany, location: editLocation, industry: editIndustry, college: editCollege.trim(), linkedinUrl, githubUrl, yearsExp }
    const ok = await updateProfessional(ME.id, fields)
    if (!ok) return
    await saveProfileSnapshot(fields)
    setEditingHeader(false)
    markSaved()
    profileSavedToast('Profile saved')
  }
  const toggleOpen = async (v: boolean) => { setOpen(v); const ok = await toggleProfessionalOpenForReferrals(v); if (ok) toast.success(v ? 'Now accepting referral requests' : 'Referral requests paused') }
  const toggleWork = async (v: boolean) => { setIsOpenToWork(v); const ok = await toggleProfessionalOpenToWork(v); if (ok) toast.success(v ? 'You are now visible in search' : 'Profile hidden from search') }
  const toggleShowOnFind = async (v: boolean) => {
    if (!user?.id) return
    setShowOnFind(v)
    if (!(await saveShowOnFind(user.id, v))) { setShowOnFind(!v); toast.error('Failed to update visibility') }
    else toast.success(v ? 'You are now visible in search' : 'Hidden from search results')
  }
  const years = yearsLabel(p.yearsExp)
  const slotsLeft = Math.max(0, p.maxPerMonth - p.usedThisMonth)
  const linkedinHref = profileLink(p.linkedinUrl, 'linkedin') ?? ''
  const githubHref = profileLink(p.githubUrl, 'github') ?? ''

  return (
    <div className="space-y-5">
      <ProgressiveChips />

      <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="surface overflow-hidden">
        <div className="relative h-16 sm:h-20" style={getBannerStyle(user?.id, bannerTheme).style}>
          <div className="absolute inset-0 bg-grid opacity-10" aria-hidden />
        </div>

        <div className="px-5 pb-5 sm:px-6 sm:pb-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:gap-4">
              <div className="relative z-10 -mt-10 shrink-0 sm:-mt-12">
                <GAvatar name={p.name} color={getProfileTheme(bannerTheme).color} className="h-20 w-20 border-4 border-card text-xl sm:h-24 sm:w-24 sm:text-2xl" />
              </div>
              <div className="min-w-0">
                <h1 className="flex flex-wrap items-center gap-2 break-words font-display text-xl font-semibold tracking-tight sm:text-2xl">
                  {p.name}
                  {p.verified && <BadgeCheck className="h-5 w-5 shrink-0 text-success" aria-label="Verified" />}
                </h1>
                <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
                  {p.designation && <span className="break-words">{p.designation}</span>}
                  {p.designation && p.company && <span>at</span>}
                  {p.company && <span className="inline-flex min-w-0 items-center gap-1.5"><CompanyChip name={p.company} className="h-5 w-5 shrink-0 text-[8px]" /><span className="truncate">{p.company}</span></span>}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {p.location && <MetaItem icon={<MapPin />}>{p.location}</MetaItem>}
                  {p.industry && <MetaItem icon={<Building2 />}>{p.industry}</MetaItem>}
                  {p.college && <MetaItem icon={<GraduationCap />}>{p.college}</MetaItem>}
                  {years && <MetaItem icon={<Briefcase />}>{years}</MetaItem>}
                </div>
              </div>
            </div>
            {!editingHeader && (
              <div className="flex flex-wrap items-center gap-2 xl:shrink-0">
                <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', open ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground')}>
                  <span className={cn('h-1.5 w-1.5 rounded-full', open ? 'bg-success' : 'bg-muted-foreground/60')} aria-hidden />
                  {open ? 'Open for referrals' : 'Referrals paused'}
                </span>
                <Button size="sm" variant="outline" onClick={startHeaderEdit}>
                  <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit profile
                </Button>
                <ProfileImportButton role="professional" loaded={ownProfileReady} />
              </div>
            )}
          </div>

          {editingHeader && (
            <div className="mt-5 border-t border-border pt-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <EditField label="Full name"><input className={editInputClass} placeholder="Your full name" value={editName} onChange={(e) => setEditName(e.target.value)} /></EditField>
                <EditField label="Title"><input className={editInputClass} placeholder="Professional title" value={editDesignation} onChange={(e) => setEditDesignation(e.target.value)} /></EditField>
                <EditField label="Company"><input className={editInputClass} placeholder="Company" value={editCompany} onChange={(e) => setEditCompany(e.target.value)} /></EditField>
                <EditField label="Location"><input className={editInputClass} placeholder="e.g. Pune, India" value={editLocation} onChange={(e) => setEditLocation(e.target.value)} /></EditField>
                <EditField label="Department or function"><input className={editInputClass} placeholder="e.g. Engineering, Product, Design" value={editIndustry} onChange={(e) => setEditIndustry(e.target.value)} /></EditField>
                <EditField label="Years of experience"><input className={editInputClass} inputMode="numeric" placeholder="e.g. 5" value={editYears} onChange={(e) => setEditYears(e.target.value)} /></EditField>
                <EditField label="College (for affinity matching)"><input className={editInputClass} placeholder="College" value={editCollege} onChange={(e) => setEditCollege(e.target.value)} /></EditField>
                <EditField label="LinkedIn"><input className={editInputClass} placeholder="linkedin.com/in/yourname" value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} /></EditField>
                <EditField label="GitHub"><input className={editInputClass} placeholder="github.com/yourname" value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} /></EditField>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={cancelHeaderEdit}><X className="mr-1.5 h-3.5 w-3.5" /> Cancel</Button>
                <Button size="sm" onClick={saveHeader}><Check className="mr-1.5 h-4 w-4" /> Save</Button>
              </div>
            </div>
          )}
        </div>
      </motion.section>

      <StatGrid className="lg:grid-cols-2">
        <StatTile label="Referrals done" value={p.referralsCompleted} hint="All time" />
        <StatTile label="Slots this month" value={<>{p.usedThisMonth}<span className="text-base text-muted-foreground">/{p.maxPerMonth}</span></>} hint={`${slotsLeft} left`} />
      </StatGrid>

      <OwnerColumns
        railLabel="Profile status and links"
        stickyRail={false}
        main={<>
          <ProfileSection
            title="About"
            icon={<Info className="h-4 w-4 text-primary" />}
            action={!editingAbout && <Button variant="ghost" size="sm" className="h-8 text-primary" aria-label="Edit about" onClick={() => { setBio(ME.bio); setEditingAbout(true) }}><Pencil className="h-3.5 w-3.5" /></Button>}
          >
            {editingAbout ? (
              <div className="space-y-3">
                <Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={4} className="resize-none text-sm leading-relaxed" />
                <div className="flex justify-end"><WritingAssist value={bio} onApply={setBio} /></div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => { setBio(ME.bio); setEditingAbout(false) }}><X className="mr-1 h-3.5 w-3.5" /> Cancel</Button>
                  <Button size="sm" onClick={async () => { const ok = await updateProfessional(ME.id, { bio }); if (!ok) return; await saveProfileSnapshot({ bio }); setEditingAbout(false); toast.success('About section saved') }}><Check className="mr-1 h-3.5 w-3.5" /> Save</Button>
                </div>
              </div>
            ) : p.bio?.trim() ? (
              <ExpandableText text={p.bio} />
            ) : (
              <button type="button" onClick={() => { setBio(ME.bio); setEditingAbout(true) }} className="text-sm text-muted-foreground hover:text-foreground">
                Add a short bio so job seekers know who they're asking. <span className="text-primary">Write one</span>
              </button>
            )}
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-border pt-4 text-sm">
              <div><dt className="text-xs text-muted-foreground">Years of experience</dt><dd className="mt-0.5 font-mono font-medium tabular-nums">{p.yearsExp > 0 ? `${p.yearsExp} yrs` : '—'}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Department or function</dt><dd className="mt-0.5 font-medium">{p.industry || '—'}</dd></div>
            </dl>
          </ProfileSection>

          {experienceReady && (
            <ExperienceTab
              experience={p.experience ?? []}
              onAdd={(e) => saveExperience([...(p.experience ?? []), e], 'Experience added')}
              onEdit={(i, e) => saveExperience((p.experience ?? []).map((x, j) => (j === i ? e : x)), 'Experience updated')}
              onDelete={(i) => saveExperience((p.experience ?? []).filter((_, j) => j !== i), 'Experience removed')}
            />
          )}

          <ProfileSection
            title="Skills & technologies"
            icon={<Wrench className="h-4 w-4 text-primary" />}
            action={!showSkillInput && <Button variant="ghost" size="sm" className="h-8 text-primary" aria-label="Add skills" onClick={() => setShowSkillInput(true)}><Plus className="h-3.5 w-3.5" /></Button>}
          >
            <div className="flex flex-wrap gap-2">
              {p.skills.map((s) => (
                <span key={s} className="group inline-flex max-w-full items-center gap-1 rounded-md bg-muted py-0.5 pl-2 pr-1 text-xs text-foreground/90">
                  <span className="break-words">{s}</span>
                  <button type="button" aria-label={`Remove ${s}`} className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-foreground" onClick={() => setDeleteConfirm({ open: true, type: 'skill', value: s })}>
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {p.skills.length === 0 && !showSkillInput && <p className="text-sm text-muted-foreground">No skills yet. Skills power matching with job seekers.</p>}
            </div>
            {showSkillInput && (
              <div className="mt-3 flex items-center gap-2">
                <input
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  placeholder="Skill, or paste a list"
                  aria-label="Add skills. Separate several with commas."
                  className={cn(editInputClass, 'sm:max-w-xs')}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newSkill.trim()) {
                      const next = mergeSkills(p.skills, newSkill)
                      const added = next.length - p.skills.length
                      updateProfessional(ME.id, { skills: next })
                      setNewSkill('')
                      setShowSkillInput(false)
                      toast.success(added > 1 ? `${added} skills added` : added === 1 ? 'Skill added' : 'Already in your skills')
                    }
                    if (e.key === 'Escape') {
                      setNewSkill('')
                      setShowSkillInput(false)
                    }
                  }}
                />
                <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={() => { setNewSkill(''); setShowSkillInput(false) }}>Cancel</Button>
              </div>
            )}
          </ProfileSection>

          <ProfileSection title="Referral settings" icon={<ShieldCheck className="h-4 w-4 text-primary" />}>
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Max referrals per month</span>
                  <span className="font-mono font-semibold tabular-nums text-primary">{capacity}</span>
                </div>
                <Slider value={[capacity]} min={1} max={20} step={1} onValueChange={([v]) => { setCapacity(v); capacityRef.current = v }} className="mt-3" onValueCommit={() => { const v = capacityRef.current; void updateProfessional(ME.id, { maxPerMonth: v }).then((ok) => { if (ok) toast.success(`Capacity set to ${v}/month`) }) }} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="referral-policy" className="text-sm font-medium">Your referral policy</label>
                <p className="text-xs text-muted-foreground">Shown to job seekers before they request. Saved when you click away.</p>
                <Textarea id="referral-policy" aria-label="Referral policy" value={referralPolicy} onChange={(e) => setReferralPolicy(e.target.value)} rows={3} className="resize-none" onBlur={() => { if (referralPolicy === (p.referralPolicy ?? '')) return; void updateProfessional(ME.id, { referralPolicy }).then((ok) => { if (ok) toast.success('Policy saved') }) }} />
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
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground" aria-label={`Rename ${o}`} onClick={() => { setEditingPosition(o); setEditingPositionValue(o) }}><Pencil className="h-3.5 w-3.5" /></Button>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground" aria-label={`Remove ${o}`} onClick={() => setDeleteConfirm({ open: true, type: 'position', value: o })}><X className="h-3.5 w-3.5" /></Button>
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
                              const updated = [...p.openPositions, newPosition.trim()]
                              setNewPosition('')
                              setShowPositionInput(false)
                              void updateProfessional(ME.id, { openPositions: updated }).then((ok) => { if (ok) toast.success('Position added') })
                            }
                            if (e.key === 'Escape') {
                              setNewPosition('')
                              setShowPositionInput(false)
                            }
                          }}
                        />
                        <Button size="sm" className="h-9 text-xs" disabled={!newPosition.trim()} onClick={() => { const updated = [...p.openPositions, newPosition.trim()]; setNewPosition(''); setShowPositionInput(false); void updateProfessional(ME.id, { openPositions: updated }).then((ok) => { if (ok) toast.success('Position added') }) }}>Add</Button>
                        <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={() => { setNewPosition(''); setShowPositionInput(false) }}>Cancel</Button>
                      </div>
                    ) : (
                      <button type="button" className="flex min-h-8 items-center gap-1.5 text-sm font-medium text-primary hover:underline" onClick={() => setShowPositionInput(true)}><Plus className="h-3.5 w-3.5" /> Add a role</button>
                    )}
                  </li>
                </ul>
              </div>
            </div>
          </ProfileSection>

          {profileHistory.length > 0 && (
            <ProfileSection title="Change history" icon={<History className="h-4 w-4 text-primary" />}>
              <ol className="divide-y divide-border">
                {profileHistory.map((entry, i) => {
                  const snapshot = entry.snapshot as Record<string, unknown>
                  const fields = Object.keys(snapshot).filter((k) => snapshot[k] !== undefined && snapshot[k] !== '')
                  return (
                    <li key={i} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        <span className="font-mono tabular-nums">{new Date(entry.created_at).toLocaleString()}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {fields.map((f) => (
                          <Chip key={f} tone="default">{f}: {String(snapshot[f]).slice(0, 30)}</Chip>
                        ))}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </ProfileSection>
          )}
        </>}
        rail={<>
          <ProfileSection title="Status" icon={showOnFind ? <Eye className="h-4 w-4 text-primary" /> : <EyeOff className="h-4 w-4 text-muted-foreground" />}>
            <div className="divide-y divide-border">
              <SettingRow id="pro-open-referrals" title="Open for referrals" description="Job seekers can send you referral requests.">
                <Switch id="pro-open-referrals" checked={open} onCheckedChange={toggleOpen} />
              </SettingRow>
              <SettingRow id="pro-open-work" title="Open to work" description="Shows you're also exploring roles yourself.">
                <Switch id="pro-open-work" checked={isOpenToWork} onCheckedChange={toggleWork} />
              </SettingRow>
              <SettingRow id="pro-show-find" title="Show in search results" description={showOnFind ? 'Job seekers can find and contact you.' : 'Hidden. Only people with your link can reach you.'}>
                <Switch id="pro-show-find" checked={showOnFind} onCheckedChange={toggleShowOnFind} />
              </SettingRow>
            </div>
          </ProfileSection>

          <ProfileSection title="Company" icon={<Building2 className="h-4 w-4 text-primary" />} action={!editingHeader && p.company && <Button variant="ghost" size="sm" className="h-8 text-primary" aria-label="Edit company and role" onClick={startHeaderEdit}><Pencil className="h-3.5 w-3.5" /></Button>}>
            {p.company ? (
              <div className="flex items-center gap-3">
                <CompanyChip name={p.company} className="h-10 w-10 shrink-0 rounded-lg text-sm" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{p.company}</div>
                  <div className="truncate text-xs text-muted-foreground">{p.industry || 'Employer'}</div>
                </div>
              </div>
            ) : (
              <button type="button" onClick={startHeaderEdit} className="text-sm text-muted-foreground hover:text-foreground">Add where you work. <span className="text-primary">Edit profile</span></button>
            )}
          </ProfileSection>

          <OtherRoleLanguagesCard role="professional" userId={user?.id} />

          <ProfileSection title="Links" action={!editingHeader && <Button variant="ghost" size="sm" className="h-8 text-primary" aria-label="Edit links" onClick={startHeaderEdit}><Pencil className="h-3.5 w-3.5" /></Button>}>
            <ul className="space-y-2 text-sm">
              <li className="flex items-center justify-between gap-2">
                {linkedinHref
                  ? <><a href={linkedinHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-foreground hover:text-primary"><Linkedin className="h-4 w-4 text-[#0A66C2]" /> LinkedIn</a><button type="button" aria-label="Remove LinkedIn link" className="tap-target rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive" onClick={() => setDeleteConfirm({ open: true, type: 'link', value: 'LinkedIn' })}><X className="h-3.5 w-3.5" /></button></>
                  : <button type="button" onClick={startHeaderEdit} className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"><Linkedin className="h-4 w-4" /> Add LinkedIn</button>}
              </li>
              <li className="flex items-center justify-between gap-2">
                {githubHref
                  ? <><a href={githubHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-foreground hover:text-primary"><Github className="h-4 w-4" /> GitHub</a><button type="button" aria-label="Remove GitHub link" className="tap-target rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive" onClick={() => setDeleteConfirm({ open: true, type: 'link', value: 'GitHub' })}><X className="h-3.5 w-3.5" /></button></>
                  : <button type="button" onClick={startHeaderEdit} className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"><Github className="h-4 w-4" /> Add GitHub</button>}
              </li>
              {user?.id && (
                <li>
                  <Link to={profileUrl('professional', user.id, p.slug)} className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"><Eye className="h-4 w-4" /> See your public profile</Link>
                </li>
              )}
            </ul>
          </ProfileSection>

          {user?.id && !HIDDEN.trustHistory && <TrustScoreHistory userId={user.id} />}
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
    </div>
  )
}
