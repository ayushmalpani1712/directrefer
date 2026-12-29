import { CompanyImport } from '@/components/CompanyImport'
import { useCallback, useMemo, useState, useEffect, useRef } from 'react'
import { profileLink } from '@/lib/safeHref'
import { useNavigate } from 'react-router'
import { motion } from 'framer-motion'
import {
  Briefcase, Check, Clock, Globe, Heart, Info, Linkedin, MapPin, Pencil, Plus, Trophy, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { OtherRoleLanguagesCard } from '@/components/profile/LanguagesCard'
import { cn } from '@/lib/utils'
import { Button, ExpandableText } from '@/components/ds'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EditField, MetaItem, OwnerColumns, ProfileEditor, ProfileFacts, ProfileHero, ProfilePage, ProfileSection, ProfileStats, editInputClass } from '@/components/profile/ProfileShell'

import { Chip, CompanyChip, GAvatar } from '@/components/ui-kit'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { usePageLoading } from '@/hooks/usePageLoading'
import { useProfileDraft, draftDiffers } from '@/hooks/useProfileDraft'
import { supabase } from '@/lib/supabase'
import { ProfileSkeleton } from '@/components/ui/skeleton'
import { ProfileImportButton } from '@/components/ProfileImportButton'


export default function RecruiterProfile() {
  const { jobs, updateRecruiter, candidates, activity } = useApp()
  const { user } = useAuth()
  const loading = usePageLoading(400)
  const [recruiterCompany, setRecruiterCompany] = useState({ name: '', industry: '', size: '', website: '', linkedin: '', description: '', highlights: [] as string[], hiringStats: { timeToHire: 0, offerAccept: 0, referralShare: 0, activeJobs: jobs.filter((j) => j.stage === 'Active').length }, responseRate: 0, verified: false })
  const c = recruiterCompany
  const navigate = useNavigate()
  const profileLoadedRef = useRef(false)
  const [companyReady, setCompanyReady] = useState(false)
  const [editing, setEditing] = useState(false)
  const [profileTab, setProfileTab] = useState('about')
  const [description, setDescription] = useState(c.description)
  const [editName, setEditName] = useState(c.name)
  const [editIndustry, setEditIndustry] = useState(c.industry)
  const [editSize, setEditSize] = useState(c.size)
  const [editWebsite, setEditWebsite] = useState(c.website)
  const [editLinkedin, setEditLinkedin] = useState(c.linkedin)
  const [editingCard, setEditingCard] = useState<string | null>(null)
  const [highlights, setHighlights] = useState<string[]>(c.highlights)
  const [editHighlights, setEditHighlights] = useState('')
  const [benefits, setBenefits] = useState<string[]>([])
  const [editBenefits, setEditBenefits] = useState('')
  const [locations, setLocations] = useState<string[]>([])
  const [editLocations, setEditLocations] = useState('')
  const [savingHeader, setSavingHeader] = useState(false)
  const [savingAbout, setSavingAbout] = useState(false)
  const aboutBefore = useRef<string | null>(null)
  const [jobTitle, setJobTitle] = useState('')
  const [recruiterLoaded, setRecruiterLoaded] = useState(false)

  const loadCompany = useCallback(async () => {
    if (!user) return
    try {
      const [{ data, error }, { data: userRow }] = await Promise.all([
        supabase
          .from('profiles_recruiter')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('users')
          .select('linkedin')
          .eq('id', user.id)
          .maybeSingle(),
      ])
      if (error) throw error
      if (data) {
        setRecruiterCompany((prev) => ({
          ...prev,
          name: data.company_name ?? prev.name,
          linkedin: userRow?.linkedin ?? prev.linkedin,
          industry: data.hiring_department ?? prev.industry,
          size: data.company_size ?? prev.size,
          website: data.company_website ?? prev.website,
          description: data.company_description ?? prev.description,
          highlights: data.company_highlights ?? prev.highlights,
          hiringStats: {
            timeToHire: data.time_to_hire ?? prev.hiringStats.timeToHire,
            offerAccept: data.offer_accept_rate ?? prev.hiringStats.offerAccept,
            referralShare: data.referral_share ?? prev.hiringStats.referralShare,
            activeJobs: jobs.filter((j) => j.stage === 'Active').length,
          },
        }))
        setJobTitle(data.job_title ?? '')
        if (data.company_description) setDescription(data.company_description)
        if (data.company_highlights) setHighlights(data.company_highlights)
        if (Array.isArray(data.benefits) && data.benefits.length > 0) setBenefits(data.benefits)
        if (Array.isArray(data.office_locations) && data.office_locations.length > 0) setLocations(data.office_locations)
      }
      setRecruiterLoaded(true)
    } catch (err) {
      setRecruiterLoaded(false)
      console.error('Failed to load recruiter profile:', err)
      toast.error('Failed to load company profile')
    } finally {
      setCompanyReady(true)
    }
  }, [user, jobs])

  useEffect(() => {
    if (!user) return
    if (profileLoadedRef.current) return
    profileLoadedRef.current = true
    void loadCompany()
  }, [user, loadCompany])

  const refreshIdentity = useCallback(async () => {
    if (!user) return
    try {
      const { data, error } = await supabase
        .from('profiles_recruiter')
        .select('company_name, job_title')
        .eq('user_id', user.id)
        .maybeSingle()
      if (error) throw error
      if (data) {
        setRecruiterCompany((prev) => ({ ...prev, name: data.company_name ?? prev.name }))
        setJobTitle(data.job_title ?? '')
      }
      setRecruiterLoaded(true)
    } catch (err) {
      setRecruiterLoaded(false)
      console.error('Failed to refresh recruiter profile:', err)
      toast.error('Failed to load company profile')
    }
  }, [user])

  const recruiterExisting = useMemo(() => ({ company: c.name, jobTitle }), [c.name, jobTitle])

  const draftFields = useMemo(() => ({
    name: editName, industry: editIndustry, size: editSize, website: editWebsite, linkedin: editLinkedin,
  }), [editIndustry, editLinkedin, editName, editSize, editWebsite])
  const { loadDraft, markSaved, clearDraft } = useProfileDraft(user?.id, draftFields, editing)

  const draftCheckedRef = useRef(false)
  const draftReady = companyReady
  useEffect(() => {
    if (!user?.id || !draftReady || draftCheckedRef.current || editing) return
    draftCheckedRef.current = true
    const savedFields: Record<string, unknown> = { name: c.name, industry: c.industry, size: c.size, website: c.website, linkedin: c.linkedin }
    loadDraft().then((draft) => {
      if (draft && typeof draft === 'object' && !draftDiffers(draft, savedFields)) { void clearDraft(); return }
      if (draft && typeof draft === 'object') {
        if (draft.name) setEditName(String(draft.name))
        if (draft.industry) setEditIndustry(String(draft.industry))
        if (draft.size) setEditSize(String(draft.size))
        if (draft.website) setEditWebsite(String(draft.website))
        if (draft.linkedin) setEditLinkedin(String(draft.linkedin))
        setEditing(true)
      }
    })
  }, [user?.id, draftReady])

  // Sync local state when DB data loads
  useEffect(() => {
    setEditName((prev) => prev === c.name ? prev : c.name)
    setEditIndustry((prev) => prev === c.industry ? prev : c.industry)
    setEditSize((prev) => prev === c.size ? prev : c.size)
    setEditWebsite((prev) => prev === c.website ? prev : c.website)
    setEditLinkedin((prev) => prev === c.linkedin ? prev : c.linkedin)
  }, [c.name, c.industry, c.size, c.website, c.linkedin])

  useEffect(() => {
    setDescription((prev) => prev === c.description ? prev : c.description)
  }, [c.description])

  useEffect(() => {
    setHighlights((prev) => prev === c.highlights ? prev : c.highlights)
  }, [c.highlights])

  if (loading) {
    return (
      <ProfileSkeleton />
    )
  }

  const activeJobs = jobs.filter((j) => j.stage === 'Active')
  const screened = candidates.filter((x) => x.stage === 'Screened')
  const applicants = activeJobs.reduce((sum, j) => sum + (Number(j.applicants) || 0), 0)
  const linkedinHref = profileLink(c.linkedin, 'web') ?? ''
  const websiteHref = profileLink(c.website, 'web') ?? ''

  const startEdit = () => {
    setEditName(c.name); setEditIndustry(c.industry); setEditSize(c.size); setEditWebsite(c.website); setEditLinkedin(c.linkedin)
    setEditing(true)
  }
  const cancelEdit = () => {
    setEditName(c.name); setEditIndustry(c.industry); setEditSize(c.size); setEditWebsite(c.website); setEditLinkedin(c.linkedin)
    setDescription(c.description)
    setEditing(false)
    clearDraft()
  }
  const saveHeader = async () => {
    setSavingHeader(true)
    try {
      setRecruiterCompany((prev) => ({ ...prev, name: editName, industry: editIndustry, size: editSize, website: editWebsite, linkedin: editLinkedin, description }))
      await updateRecruiter({
        company_name: editName,
        hiring_department: editIndustry,
        company_size: editSize,
        company_website: editWebsite,
        company_description: description,
      })
      if (!user) throw new Error('Not signed in')
      const { error: linkErr } = await supabase.from('users').update({ linkedin: editLinkedin }).eq('id', user.id)
      if (linkErr) throw linkErr
      setEditing(false)
      markSaved()
      toast.success('Profile saved')
    } catch {
      toast.error('Failed to save. Please try again.')
    } finally {
      setSavingHeader(false)
    }
  }
  const notSet = <span className="font-normal text-muted-foreground">Not added</span>
  const glance = [
    { label: 'Company', value: c.name || notSet },
    { label: 'Hiring department', value: c.industry || notSet },
    { label: 'Company size', value: c.size ? `${c.size} employees` : notSet },
    { label: 'Website', value: c.website || notSet },
  ]
  const editAction = (key: string, onOpen: () => void, label: string) => editingCard !== key && (
    <Button variant="ghost" size="sm" className="h-8 text-primary" aria-label={label} onClick={() => { onOpen(); setEditingCard(key) }}><Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit</Button>
  )
  const saveRow = (onSave: () => void, saving?: boolean) => (
    <div className="flex justify-end gap-2">
      <Button variant="secondary" size="sm" onClick={() => {
        if (editingCard === 'about' && aboutBefore.current !== null) setDescription(aboutBefore.current)
        aboutBefore.current = null
        setEditingCard(null)
      }}><X className="mr-1 h-3.5 w-3.5" /> Cancel</Button>
      <Button size="sm" disabled={saving} onClick={onSave}><Check className="mr-1 h-3.5 w-3.5" /> {saving ? 'Saving…' : 'Save'}</Button>
    </div>
  )

  return (
    <ProfilePage>

      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        <ProfileHero
          avatar={<CompanyChip name={c.name} className="size-16 rounded-full text-lg sm:size-[72px] sm:text-xl" />}
          title={<span className="break-words">{c.name || 'Your company'}</span>}
          meta={(c.industry || websiteHref) ? <>
            {c.industry && <MetaItem icon={<Briefcase />}>{c.industry}</MetaItem>}
            {websiteHref && <a href={websiteHref} target="_blank" rel="noopener noreferrer" className="tap-target inline-flex min-w-0 items-center gap-1.5 text-primary hover:underline"><Globe className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{c.website}</span></a>}
          </> : undefined}
          actions={!editing ? <>
            <Button size="sm" variant="secondary" onClick={startEdit}><Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit profile</Button>
            <ProfileImportButton
              role="recruiter"
              loaded={recruiterLoaded}
              recruiterExisting={recruiterExisting}
              onSaved={() => { void refreshIdentity() }}
            />
          </> : undefined}
        />
      </motion.div>

      {editing && (
        <ProfileEditor>
              <div className="grid gap-3 sm:grid-cols-2">
                <EditField label="Company name"><input className={editInputClass} placeholder="Company name" value={editName} onChange={(e) => setEditName(e.target.value)} /></EditField>
                <EditField label="Hiring department"><input className={editInputClass} placeholder="e.g. Technology" value={editIndustry} onChange={(e) => setEditIndustry(e.target.value)} /></EditField>
                <EditField label="Company size">
                  <select className={editInputClass} value={editSize} onChange={(e) => setEditSize(e.target.value)}>
                    {!editSize && <option value="">Choose a size</option>}
                    {['1-10', '11-50', '51-200', '201-500', '500-1000', '1000+'].map((s) => (
                      <option key={s} value={s}>{s} employees</option>
                    ))}
                  </select>
                </EditField>
                <EditField label="Website"><input className={editInputClass} placeholder="e.g. acme.com" value={editWebsite} onChange={(e) => setEditWebsite(e.target.value)} /></EditField>
                <EditField label="LinkedIn"><input className={editInputClass} placeholder="e.g. linkedin.com/company/acme" value={editLinkedin} onChange={(e) => setEditLinkedin(e.target.value)} /></EditField>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <CompanyImport
                  current={{ name: editName, description, size: editSize, website: editWebsite }}
                  onApply={(v) => {
                    if (v.name) setEditName(v.name)
                    if (v.size) setEditSize(v.size)
                    if (v.website) setEditWebsite(v.website)
                    if (v.description) setDescription(v.description)
                  }}
                />
                <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={cancelEdit}><X className="mr-1.5 h-3.5 w-3.5" /> Cancel</Button>
                <Button size="sm" disabled={savingHeader} onClick={saveHeader}><Check className="mr-1.5 h-3.5 w-3.5" /> {savingHeader ? 'Saving…' : 'Save'}</Button>
                </div>
              </div>
        </ProfileEditor>
      )}

      <ProfileStats
        items={[
          { label: 'Active jobs', value: activeJobs.length, hint: 'Open right now' },
          { label: 'Applicants', value: applicants, hint: 'Across active jobs' },
          { label: 'Candidates', value: candidates.length, hint: 'In your pipeline' },
          { label: 'Screened', value: screened.length, hint: 'Moved past screening' },
        ]}
      />

      <OwnerColumns
        railLabel="Company details and activity"
        main={<>
          <Tabs id="profile-tabs" value={profileTab} onValueChange={setProfileTab} className="w-full scroll-mt-24">
            <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-[hsl(var(--surface-border))] bg-transparent px-3 pt-2 [-ms-overflow-style:none] [scrollbar-width:none] sm:px-4 [&::-webkit-scrollbar]:hidden">
              {[{ value: 'about', label: 'About' }, { value: 'jobs', label: 'Jobs' }, { value: 'candidates', label: 'Candidates' }].map(({ value, label }) => (
                <TabsTrigger key={value} value={value} className="-mb-px h-11 flex-none shrink-0 whitespace-nowrap rounded-none border-0 border-b-2 border-transparent px-3 py-0 dark:data-[state=active]:border-primary dark:data-[state=active]:bg-transparent text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none sm:text-sm">{label}</TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="about" className="mt-0">
          <ProfileSection title={`About ${c.name || 'your company'}`} icon={<Info className="h-4 w-4 text-primary" />} action={editAction('about', () => { setEditHighlights(highlights.join(', ')); aboutBefore.current = description }, 'Edit about')}>
            {editingCard === 'about' ? (
              <div className="space-y-4">
                <EditField label="Company overview">
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className={cn(editInputClass, 'h-auto py-2 leading-relaxed')}
                    rows={4}
                    placeholder="Tell candidates what your company does, its history, and culture..."
                  />
                </EditField>
                <EditField label="Highlights (separate with commas)">
                  <input value={editHighlights} onChange={(e) => setEditHighlights(e.target.value)} className={editInputClass} placeholder="Separate highlights with commas..." />
                </EditField>
                <div className="flex flex-wrap gap-1.5">
                  {editHighlights.split(',').map((h) => h.trim()).filter(Boolean).map((h) => <Chip key={h} tone="primary">{h}</Chip>)}
                </div>
                {saveRow(async () => {
                  setSavingAbout(true)
                  try {
                    const parsedHighlights = editHighlights.split(',').map((h) => h.trim()).filter(Boolean)
                    setHighlights(parsedHighlights)
                    setRecruiterCompany((prev) => ({ ...prev, description, highlights: parsedHighlights }))
                    await updateRecruiter({ company_description: description, company_highlights: parsedHighlights })
                    setEditingCard(null)
                    toast.success('About section saved')
                  } catch {
                    toast.error('Failed to save. Please try again.')
                  } finally {
                    setSavingAbout(false)
                  }
                }, savingAbout)}
              </div>
            ) : (
              <div className="space-y-4">
                {description?.trim()
                  ? <ExpandableText text={description} />
                  : <p className="text-sm text-muted-foreground">Add a short overview so candidates know who's hiring.</p>}
                {highlights.length > 0 && <div className="flex flex-wrap gap-2">{highlights.map((h) => <Chip key={h} tone="primary">{h}</Chip>)}</div>}
              </div>
            )}
          </ProfileSection>

          <ProfileSection title="Benefits & perks" icon={<Heart className="h-4 w-4 text-primary" />} action={editAction('benefits', () => setEditBenefits(benefits.join(', ')), 'Edit benefits')}>
            {editingCard === 'benefits' ? (
              <div className="space-y-3">
                <input value={editBenefits} onChange={(e) => setEditBenefits(e.target.value)} className={editInputClass} placeholder="Separate benefits with commas..." aria-label="Benefits, separated with commas" />
                <div className="flex flex-wrap gap-1.5">
                  {editBenefits.split(',').map((b) => b.trim()).filter(Boolean).map((b) => <Chip key={b} tone="primary">{b}</Chip>)}
                </div>
                {saveRow(async () => {
                  const newBenefits = editBenefits.split(',').map((b) => b.trim()).filter(Boolean)
                  const prevBenefits = [...benefits]
                  setBenefits(newBenefits)
                  setEditingCard(null)
                  if (user) {
                    const { error } = await supabase.from('profiles_recruiter').update({ benefits: newBenefits }).eq('user_id', user.id)
                    if (error) { setBenefits(prevBenefits); toast.error('Failed to save benefits'); return }
                  }
                  toast.success('Benefits saved')
                })}
              </div>
            ) : benefits.length > 0 ? (
              <div className="flex flex-wrap gap-2">{benefits.map((b) => <Chip key={b} tone="primary">{b}</Chip>)}</div>
            ) : (
              <p className="text-sm text-muted-foreground">List what you offer, like health cover or remote days.</p>
            )}
          </ProfileSection>
            </TabsContent>
            <TabsContent value="jobs" className="mt-0">
          <ProfileSection
            title={<>Open positions <span className="font-mono tabular-nums text-muted-foreground">{activeJobs.length}</span></>}
            icon={<Briefcase className="h-4 w-4 text-primary" />}
            action={<Button variant="ghost" size="sm" className="h-8 text-primary" aria-label="Post a job" onClick={() => navigate('/recruiter/jobs')}><Plus className="h-3.5 w-3.5" /></Button>}
          >
            {activeJobs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active jobs. <button type="button" className="tap-target text-primary hover:underline" onClick={() => navigate('/recruiter/jobs')}>Post a job</button></p>
            ) : (
              <ul className="divide-y divide-border">
                {activeJobs.map((j) => (
                  <li key={j.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <div className="break-words text-sm font-medium">{j.title}</div>
                      <div className="mt-0.5 text-xs text-muted-foreground">{[j.location, j.type, j.salary].filter(Boolean).join(' · ')}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-sm font-semibold tabular-nums">{j.applicants}</div>
                      <div className="text-[11px] text-muted-foreground">applicants</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ProfileSection>
            </TabsContent>
            <TabsContent value="candidates" className="mt-0">
          <ProfileSection title="Screened candidates" icon={<Trophy className="h-4 w-4 text-primary" />}>
            {screened.length === 0 ? (
              <p className="text-sm text-muted-foreground">No candidates screened yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {screened.map((x) => (
                  <li key={x.id} className="flex items-center gap-3">
                    <GAvatar name={x.name} userId={x.id} className="h-8 w-8 text-xs" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{x.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{x.role}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ProfileSection>

          <ProfileSection title="Recent activity" icon={<Clock className="h-4 w-4 text-primary" />}>
            {activity.length === 0 ? (
              <p className="text-sm text-muted-foreground">No recent activity.</p>
            ) : (
              <ol className="divide-y divide-border">
                {activity.slice(0, 5).map((a) => (
                  <li key={a.id} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="text-sm leading-snug text-foreground">{a.text}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{a.time}</p>
                  </li>
                ))}
              </ol>
            )}
          </ProfileSection>
            </TabsContent>
          </Tabs>
        </>}
        rail={<>
          <ProfileSection title="At a glance" action={!editing && <Button variant="ghost" size="sm" className="h-8 text-primary" aria-label="Edit company details" onClick={startEdit}><Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit</Button>}>
            <ProfileFacts items={glance} />
          </ProfileSection>

          <ProfileSection title="Links" action={!editing && <Button variant="ghost" size="sm" className="h-8 text-primary" aria-label="Edit links" onClick={startEdit}><Pencil className="h-3.5 w-3.5" /></Button>}>
            <ul className="space-y-2 text-sm">
              <li>
                {websiteHref
                  ? <a href={websiteHref} target="_blank" rel="noopener noreferrer" className="tap-target inline-flex items-center gap-2 text-foreground hover:text-primary"><Globe className="h-4 w-4" /> Website</a>
                  : <button type="button" onClick={startEdit} className="tap-target inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"><Globe className="h-4 w-4" /> Add website</button>}
              </li>
              <li>
                {linkedinHref
                  ? <a href={linkedinHref} target="_blank" rel="noopener noreferrer" className="tap-target inline-flex items-center gap-2 text-foreground hover:text-primary"><Linkedin className="h-4 w-4 text-[#0A66C2]" /> LinkedIn</a>
                  : <button type="button" onClick={startEdit} className="tap-target inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"><Linkedin className="h-4 w-4" /> Add LinkedIn</button>}
              </li>
            </ul>
          </ProfileSection>

          <OtherRoleLanguagesCard role="recruiter" userId={user?.id} />

          <ProfileSection title="Office locations" icon={<MapPin className="h-4 w-4 text-primary" />} action={editAction('locations', () => setEditLocations(locations.join(', ')), 'Edit office locations')}>
            {editingCard === 'locations' ? (
              <div className="space-y-3">
                <input value={editLocations} onChange={(e) => setEditLocations(e.target.value)} className={editInputClass} placeholder="Separate locations with commas..." aria-label="Office locations, separated with commas" />
                <div className="flex flex-wrap gap-1.5">
                  {editLocations.split(',').map((l) => l.trim()).filter(Boolean).map((l) => (
                    <span key={l} className="flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" /> {l}</span>
                  ))}
                </div>
                {saveRow(async () => {
                  const newLocations = editLocations.split(',').map((l) => l.trim()).filter(Boolean)
                  const prevLocations = [...locations]
                  setLocations(newLocations)
                  setEditingCard(null)
                  if (user) {
                    const { error } = await supabase.from('profiles_recruiter').update({ office_locations: newLocations }).eq('user_id', user.id)
                    if (error) { setLocations(prevLocations); toast.error('Failed to save locations'); return }
                  }
                  toast.success('Office locations saved')
                })}
              </div>
            ) : locations.length > 0 ? (
              <ul className="space-y-1.5">
                {locations.map((l) => <li key={l} className="flex items-center gap-2 text-sm"><MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /> {l}</li>)}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Add where your teams work.</p>
            )}
          </ProfileSection>
        </>}
      />
    </ProfilePage>
  )
}
