import { useBusy } from '@/hooks/useBusy'
import { profileSavedToast } from '@/lib/profileToast'
import { useMemo, useState, useRef, useEffect } from 'react'
import { profileLink } from '@/lib/safeHref'
import { Link } from 'react-router'
import { motion } from 'framer-motion'
import { Briefcase, FileText, BadgeCheck, Award, Download, Pencil, Linkedin, Github, Globe, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import ResumePreview from '@/components/ResumePreview'
import { openStoredFile } from '@/lib/fileUrl'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { GAvatar, Chip } from '@/components/ui-kit'
import { Button, ExpandableText, StatusBadge } from '@/components/ds'
import { EditField, OwnerColumns, ProfileFacts, ProfilePage, ProfileSection, ProfileStats, editInputClass } from '@/components/profile/ProfileShell'
import { TrustScoreHistory } from '@/components/TrustScoreHistory'
import { HIDDEN } from '@/config/features'
import { resumeDownloadAction } from '@/lib/resumeDownload'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ProfileSkeleton } from '@/components/ui/skeleton'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { ProfileImportButton } from '@/components/ProfileImportButton'
import { TextListCard } from '@/components/profile/TextListCard'
import { LanguagesCard } from '@/components/profile/LanguagesCard'
import { CertificationList } from '@/components/profile/ProfileLists'
import { splitCertifications } from '@/lib/resumeLists'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { usePageLoading } from '@/hooks/usePageLoading'
import { useProfileDraft, draftDiffers } from '@/hooks/useProfileDraft'
import { uploadResume, deleteResume } from '@/lib/db'
import { cn } from '@/lib/utils'

import { ProfileHeader } from '@/components/profile/ProfileHeader'
import { scrollBehavior } from '@/lib/motion'
import { ProfileSidebar, type ProfileSection as SidebarSection } from '@/components/profile/ProfileSidebar'
import { AboutTab } from '@/components/profile/AboutTab'
import { ExperienceTab } from '@/components/profile/ExperienceTab'
import { EducationTab } from '@/components/profile/EducationTab'
import { ProjectsTab } from '@/components/profile/ProjectsTab'
import { SkillsTab } from '@/components/profile/SkillsTab'

export default function StudentProfile() {
  const {
    professionals, student, requests,
    updateStudent, addStudentSkill, addStudentProject,
    setStudentResume,
    removeStudentProject,
    replaceStudentProject,
    removeStudentExperience,
    removeStudentEducation,
    removeStudentResume, removeStudentSkill,
    toggleStudentOpenToWork,
  } = useApp()
  const saving = useBusy()
  const { user } = useAuth()
  const { loaded: ownProfileReady } = useOnboardingData()
  const [profileTab, setProfileTab] = useState('about')
  const goToSection = (section: SidebarSection) => {
    if (section === 'top') { window.scrollTo({ top: 0, behavior: scrollBehavior() }); return }
    if (section === 'resume') { document.getElementById('profile-resume')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' }); return }
    setProfileTab(section)
    document.getElementById('profile-tabs')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
  }
  const loading = usePageLoading(450)
  const s = student

  const [openToWork, setOpenToWork] = useState(s.openToWork)
  const [bannerTheme, setBannerTheme] = useState<string | null>(s.bannerTheme ?? null)

  useEffect(() => {
    setOpenToWork((prev) => (prev === s.openToWork ? prev : s.openToWork))
  }, [s.openToWork])

  useEffect(() => {
    setBannerTheme(s.bannerTheme ?? null)
  }, [s.bannerTheme])

  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState(s.name)
  const [editHeadline, setEditHeadline] = useState(s.headline)
  const [editLocation, setEditLocation] = useState(s.location)
  const [editLinkedin, setEditLinkedin] = useState(s.links.linkedin)
  const [editGithub, setEditGithub] = useState(s.links.github)

  useEffect(() => {
    setEditName((prev) => (prev === s.name ? prev : s.name))
    setEditHeadline((prev) => (prev === s.headline ? prev : s.headline))
    setEditLocation((prev) => (prev === s.location ? prev : s.location))
    setEditLinkedin((prev) => (prev === s.links.linkedin ? prev : s.links.linkedin))
    setEditGithub((prev) => (prev === s.links.github ? prev : s.links.github))
  }, [s.name, s.headline, s.location, s.links.linkedin, s.links.github])

  const draftFields = useMemo(() => ({
    name: editName, headline: editHeadline, location: editLocation,
    linkedin: editLinkedin, github: editGithub,
  }), [editGithub, editHeadline, editLinkedin, editLocation, editName])
  const { loadDraft, markSaved, clearDraft } = useProfileDraft(user?.id, draftFields, editing)

  const draftCheckedRef = useRef(false)
  const draftReady = !loading
  useEffect(() => {
    if (!user?.id || !draftReady || draftCheckedRef.current || editing) return
    draftCheckedRef.current = true
    const savedFields: Record<string, unknown> = { name: s.name, headline: s.headline, location: s.location, linkedin: s.links.linkedin, github: s.links.github }
    loadDraft().then((draft) => {
      if (draft && typeof draft === 'object' && !draftDiffers(draft, savedFields)) { void clearDraft(); return }
      if (draft && typeof draft === 'object') {
        if (draft.name) setEditName(String(draft.name))
        if (draft.headline) setEditHeadline(String(draft.headline))
        if (draft.location) setEditLocation(String(draft.location))
        if (draft.linkedin) setEditLinkedin(String(draft.linkedin))
        if (draft.github) setEditGithub(String(draft.github))
        setEditing(true)
      }
    })
  }, [user?.id, draftReady])

  const resumeInputRef = useRef<HTMLInputElement>(null)
  const myRequests = requests.filter((r) => r.requesterId === user?.id)

  // Resume
  const [showResumeConfirm, setShowResumeConfirm] = useState(false)
  const [showResumePreview, setShowResumePreview] = useState(false)
  const [resumeUploading, setResumeUploading] = useState(false)

  // Career preferences
  const [showCareerEdit, setShowCareerEdit] = useState(false)
  const [editPreferredRoles, setEditPreferredRoles] = useState(s.preferredRoles.join(', '))
  const [editPreferredCompanies, setEditPreferredCompanies] = useState(s.preferredCompanies.join(', '))
  const [editCareerInterests, setEditCareerInterests] = useState(s.careerInterests.join(', '))
  const [editExpectedSalary, setEditExpectedSalary] = useState(s.expectedSalary)

  // Job preferences
  const [showJobPrefEdit, setShowJobPrefEdit] = useState(false)
  const [editNoticePeriod, setEditNoticePeriod] = useState(s.noticePeriod || '')
  const [editWorkPreference, setEditWorkPreference] = useState(s.workPreference || '')
  const [editWhyFit, setEditWhyFit] = useState(s.whyFit || '')

  useEffect(() => {
    setEditPreferredRoles((prev) => (prev === s.preferredRoles.join(', ') ? prev : s.preferredRoles.join(', ')))
    setEditPreferredCompanies((prev) => (prev === s.preferredCompanies.join(', ') ? prev : s.preferredCompanies.join(', ')))
    setEditCareerInterests((prev) => (prev === s.careerInterests.join(', ') ? prev : s.careerInterests.join(', ')))
    setEditExpectedSalary((prev) => (prev === s.expectedSalary ? prev : s.expectedSalary))
  }, [s.preferredRoles, s.preferredCompanies, s.careerInterests, s.expectedSalary])

  useEffect(() => {
    setEditNoticePeriod((prev) => (prev === (s.noticePeriod || '') ? prev : (s.noticePeriod || '')))
    setEditWorkPreference((prev) => (prev === (s.workPreference || '') ? prev : (s.workPreference || '')))
    setEditWhyFit((prev) => (prev === (s.whyFit || '') ? prev : (s.whyFit || '')))
  }, [s.noticePeriod, s.workPreference, s.whyFit])

  // --- Handlers ---
  async function handleSaveProfile() {
    if (!editName.trim()) {
      toast.error('Name cannot be empty')
      return
    }
    const ok = await updateStudent({ name: editName.trim(), headline: editHeadline.trim(), location: editLocation.trim(), links: { linkedin: editLinkedin.trim(), github: editGithub.trim(), website: s.links.website } })
    if (!ok) return
    setEditing(false)
    markSaved()
    profileSavedToast('Profile updated')
  }

  function handleCancelEdit() {
    setEditName(s.name)
    setEditHeadline(s.headline)
    setEditLocation(s.location)
    setEditLinkedin(s.links.linkedin)
    setEditGithub(s.links.github)
    setEditing(false)
    markSaved()
  }

  async function handleSaveCareer() {
    const parseList = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean)
    const ok = await updateStudent({
      preferredRoles: parseList(editPreferredRoles),
      preferredCompanies: parseList(editPreferredCompanies),
      careerInterests: parseList(editCareerInterests),
      expectedSalary: editExpectedSalary.trim(),
    })
    if (!ok) return
    setShowCareerEdit(false)
    toast.success('Career preferences updated')
  }

  function handleCancelCareerEdit() {
    setEditPreferredRoles(s.preferredRoles.join(', '))
    setEditPreferredCompanies(s.preferredCompanies.join(', '))
    setEditCareerInterests(s.careerInterests.join(', '))
    setEditExpectedSalary(s.expectedSalary)
    setShowCareerEdit(false)
  }

  async function handleSaveJobPrefs() {
    const ok = await updateStudent({
      noticePeriod: editNoticePeriod.trim(),
      workPreference: editWorkPreference.trim(),
      whyFit: editWhyFit.trim(),
    })
    if (!ok) return
    setShowJobPrefEdit(false)
    toast.success('Job preferences updated')
  }

  function handleCancelJobPrefEdit() {
    setEditNoticePeriod(s.noticePeriod || '')
    setEditWorkPreference(s.workPreference || '')
    setEditWhyFit(s.whyFit || '')
    setShowJobPrefEdit(false)
  }

  function handleAddExperience(exp: { title: string; org: string; period: string; desc: string }) {
    void updateStudent({ experience: [...s.experience, exp] }).then((ok) => { if (ok) toast.success('Experience added') })
  }

  function handleEditExperience(i: number, exp: { title: string; org: string; period: string; desc: string }) {
    const updated = [...s.experience]
    updated[i] = exp
    void updateStudent({ experience: updated }).then((ok) => { if (ok) toast.success('Experience updated') })
  }

  function handleDeleteExperience(i: number) {
    removeStudentExperience(i)
    toast.success('Experience removed')
  }

  function handleAddEducation(edu: { school: string; degree: string; period: string; detail: string }) {
    void updateStudent({ education: [...s.education, edu] }).then((ok) => { if (ok) toast.success('Education added') })
  }

  function handleEditEducation(i: number, edu: { school: string; degree: string; period: string; detail: string }) {
    const updated = [...s.education]
    updated[i] = edu
    void updateStudent({ education: updated }).then((ok) => { if (ok) toast.success('Education updated') })
  }

  function handleDeleteEducation(i: number) {
    removeStudentEducation(i)
    toast.success('Education removed')
  }

  function handleAddProject(proj: { name: string; desc: string; tags: string[] }) {
    addStudentProject(proj)
    toast.success('Project added')
  }

  function handleEditProject(oldName: string, proj: { name: string; desc: string; tags: string[] }) {
    replaceStudentProject(oldName, proj)
    toast.success('Project updated')
  }

  function handleDeleteProject(name: string) {
    removeStudentProject(name)
    toast.success('Project removed')
  }

  function handleAddSkill(skill: string) {
    addStudentSkill(skill)
    toast.success('Skill added')
  }

  function handleRemoveSkill(skill: string) {
    removeStudentSkill(skill)
    toast.success('Skill removed')
  }

  async function handleResumeUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') {
      toast.error('Please select a PDF file')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be under 10 MB')
      return
    }
    if (file.size === 0) {
      toast.error('File is empty')
      return
    }
    if (!user) return
    setResumeUploading(true)
    try {
      const result = await uploadResume(user.id, file)
      if (result) {
        const sizeKB = result.size / 1024
        const sizeStr = sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${Math.round(sizeKB)} KB`
        setStudentResume({ name: result.name, size: sizeStr, date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), url: result.url })
        toast.success('Resume uploaded successfully')
      } else {
        toast.error('Failed to upload resume. Please try again.')
      }
    } catch {
      toast.error('Upload failed. Please try again.')
    } finally {
      setResumeUploading(false)
    }
    e.target.value = ''
  }

  function handleDownloadResume() {
    const action = resumeDownloadAction(s.resumeFile)
    if (action === 'none') {
      toast.warning('No resume to download. Upload one first.')
      return
    }
    if (action === 'missing' || !s.resumeFile?.url) {
      toast.error('We could not find your resume file. Please upload it again.')
      return
    }
    openStoredFile(s.resumeFile.url)
      .then(() => toast.success('Resume opened'))
      .catch((err: Error) => toast.error(err.message))
  }

  async function handleDeleteResume() {
    if (!user) return
    try {
      const result = await deleteResume(user.id)
      if (result) {
        removeStudentResume()
        setShowResumeConfirm(false)
        toast.success('Resume removed')
      } else {
        toast.error('Failed to delete resume. Please try again.')
      }
    } catch {
      toast.error('Failed to delete resume. Please try again.')
    }
  }

  if (loading) return <ProfileSkeleton />

  const profileTabs = [
    { value: 'about', label: 'About' },
    { value: 'experience', label: 'Experience' },
    { value: 'education', label: 'Education' },
    { value: 'projects', label: 'Projects' },
    { value: 'skills', label: 'Skills' },
    { value: 'preferences', label: 'Preferences' },
    { value: 'referrals', label: 'Referrals' },
  ]
  const countWhere = (match: (status: string) => boolean) => myRequests.filter((r) => match(r.status)).length
  const acceptedCount = countWhere((st) => st === 'accepted')
  const referredCount = countWhere((st) => st === 'referral_submitted' || st === 'application_submitted' || st === 'closed')
  const startEditing = () => {
    setEditName(s.name)
    setEditHeadline(s.headline)
    setEditLocation(s.location)
    setEditing(true)
    requestAnimationFrame(() => document.getElementById('profile-header')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' }))
  }
  const fieldLabel = 'text-xs font-medium text-muted-foreground'
  const notSet = <span className="text-xs text-muted-foreground">Not set</span>
  const missing = <span className="font-normal text-muted-foreground">Not added</span>
  const glance = [
    { label: 'Status', value: openToWork ? 'Open to work' : 'Not looking' },
    { label: 'Location', value: s.location || missing },
    { label: 'Notice period', value: s.noticePeriod || missing },
    { label: 'Work preference', value: s.workPreference || missing },
  ]
  const editLink = (label: string, onClick: () => void) => (
    <Button variant="ghost" size="sm" className="h-8 text-primary" onClick={onClick} aria-label={label}><Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit</Button>
  )

  return (
    <ProfilePage>
      <input ref={resumeInputRef} type="file" accept=".pdf" className="hidden" onChange={handleResumeUpload} />

      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
        <ProfileHeader
          student={s}
          userId={user?.id}
          editing={editing}
          editName={editName}
          editHeadline={editHeadline}
          editLocation={editLocation}
          editLinkedin={editLinkedin}
          editGithub={editGithub}
          setEditName={setEditName}
          setEditHeadline={setEditHeadline}
          setEditLocation={setEditLocation}
          setEditLinkedin={setEditLinkedin}
          setEditGithub={setEditGithub}
          handleSaveProfile={() => saving.run(handleSaveProfile, 'header')}
          saving={saving.busyKey === 'header'}
          handleCancelEdit={handleCancelEdit}
          openToWork={openToWork}
          onToggleOpenToWork={async (v) => {
            setOpenToWork(v)
            const ok = await toggleStudentOpenToWork(v)
            if (ok) toast.success(v ? 'You are now visible in search' : 'Profile hidden from search')
          }}
          bannerTheme={bannerTheme}
          onResumeDownload={handleDownloadResume}
          importAction={<ProfileImportButton role="student" loaded={ownProfileReady} />}
        />
      </motion.div>

      <ProfileStats
        items={[
          { label: 'Requests sent', value: myRequests.length, hint: 'All time' },
          { label: 'Accepted', value: acceptedCount, hint: 'By a professional' },
          { label: 'Referred', value: referredCount, hint: 'Referral submitted' },
          { label: 'Profile strength', value: `${s.profileCompletion}%`, hint: s.profileCompletion >= 80 ? 'Looking good' : 'Fill in the gaps' },
        ]}
      />

      <OwnerColumns
        railLabel="Profile strength and links"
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
              <AboutTab student={s} onEdit={startEditing} />
          <LanguagesCard
            items={s.languages}
            onSave={async (languages) => {
              const ok = await updateStudent({ languages })
              if (ok) toast.success('Languages updated')
              return ok
            }}
          />

          <>
            <TextListCard
              title="Certifications"
              noun="certification"
              icon={<BadgeCheck className="h-4 w-4 text-primary" />}
              items={splitCertifications(s.certifications)}
              placeholder="e.g. AWS Cloud Practitioner, Amazon"
              renderItems={(items) => <CertificationList items={items} />}
              onSave={async (certifications) => {
                const ok = await updateStudent({ certifications })
                if (ok) toast.success('Certifications updated')
                return ok
              }}
            />
            <TextListCard
              title="Achievements"
              noun="achievement"
              icon={<Award className="h-4 w-4 text-primary" />}
              items={s.achievements}
              placeholder="e.g. Won the college hackathon, 2025"
              onSave={async (achievements) => {
                const ok = await updateStudent({ achievements })
                if (ok) toast.success('Achievements updated')
                return ok
              }}
            />
          </>
            </TabsContent>
            <TabsContent value="experience" className="mt-0">
              <ExperienceTab experience={s.experience} onAdd={handleAddExperience} onEdit={handleEditExperience} onDelete={handleDeleteExperience} />
            </TabsContent>
            <TabsContent value="education" className="mt-0">
              <EducationTab education={s.education} onAdd={handleAddEducation} onEdit={handleEditEducation} onDelete={handleDeleteEducation} />
            </TabsContent>
            <TabsContent value="projects" className="mt-0">
              <ProjectsTab projects={s.projects} onAdd={handleAddProject} onEdit={handleEditProject} onDelete={handleDeleteProject} />
            </TabsContent>
            <TabsContent value="skills" className="mt-0">
              <SkillsTab skills={s.skills} onAdd={handleAddSkill} onRemove={handleRemoveSkill} />
            </TabsContent>
            <TabsContent value="preferences" className="mt-0">
          <ProfileSection title="Career preferences" icon={<Briefcase className="h-4 w-4 text-primary" />} action={!showCareerEdit && editLink('Edit career preferences', () => setShowCareerEdit(true))}>
            {showCareerEdit ? (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <EditField label="Preferred roles"><input className={editInputClass} placeholder="e.g. Frontend Engineer, PM" value={editPreferredRoles} onChange={(e) => setEditPreferredRoles(e.target.value)} /></EditField>
                  <EditField label="Preferred companies"><input className={editInputClass} placeholder="e.g. Google, Microsoft" value={editPreferredCompanies} onChange={(e) => setEditPreferredCompanies(e.target.value)} /></EditField>
                  <EditField label="Career interests"><input className={editInputClass} placeholder="e.g. AI, Cloud Computing" value={editCareerInterests} onChange={(e) => setEditCareerInterests(e.target.value)} /></EditField>
                  <EditField label="Expected salary"><input className={editInputClass} placeholder="e.g. 8-12 LPA" value={editExpectedSalary} onChange={(e) => setEditExpectedSalary(e.target.value)} /></EditField>
                </div>
                <p className="text-xs text-muted-foreground">Separate values with commas.</p>
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={handleCancelCareerEdit}>Cancel</Button>
                  <Button size="sm" loading={saving.busyKey === 'career'} onClick={() => saving.run(handleSaveCareer, 'career')}>Save</Button>
                </div>
              </div>
            ) : (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className={fieldLabel}>Preferred roles</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">{s.preferredRoles.length > 0 ? s.preferredRoles.map((r) => <Chip key={r}>{r}</Chip>) : notSet}</dd>
                </div>
                <div>
                  <dt className={fieldLabel}>Preferred companies</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">{s.preferredCompanies.length > 0 ? s.preferredCompanies.map((c) => <Chip key={c} tone="outline">{c}</Chip>) : notSet}</dd>
                </div>
                <div>
                  <dt className={fieldLabel}>Career interests</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">{s.careerInterests.length > 0 ? s.careerInterests.map((c) => <Chip key={c}>{c}</Chip>) : notSet}</dd>
                </div>
                <div>
                  <dt className={fieldLabel}>Expected salary</dt>
                  <dd className="mt-1.5 break-words font-medium">{s.expectedSalary || notSet}</dd>
                </div>
              </dl>
            )}
          </ProfileSection>

          <ProfileSection title="Job preferences" icon={<Briefcase className="h-4 w-4 text-primary" />} action={!showJobPrefEdit && editLink('Edit job preferences', () => setShowJobPrefEdit(true))}>
            {showJobPrefEdit ? (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <EditField label="Notice period">
                    <select className={editInputClass} value={editNoticePeriod} onChange={(e) => setEditNoticePeriod(e.target.value)}>
                      <option value="">Select notice period</option>
                      <option value="Immediately available">Immediately available</option>
                      <option value="Within 15 days">Within 15 days</option>
                      <option value="Within 30 days">Within 30 days</option>
                      <option value="Within 60 days">Within 60 days</option>
                      <option value="Within 90 days">Within 90 days</option>
                    </select>
                  </EditField>
                  <EditField label="Work preference">
                    <select className={editInputClass} value={editWorkPreference} onChange={(e) => setEditWorkPreference(e.target.value)}>
                      <option value="">Select work preference</option>
                      <option value="Remote">Remote</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="On-site">On-site</option>
                      <option value="Flexible">Flexible</option>
                    </select>
                  </EditField>
                </div>
                <EditField label="Why I'm a fit">
                  <textarea className={cn(editInputClass, 'h-auto resize-none py-2')} rows={3} placeholder="e.g. 3 years building React apps at a fintech..." value={editWhyFit} onChange={(e) => setEditWhyFit(e.target.value)} />
                </EditField>
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={handleCancelJobPrefEdit}>Cancel</Button>
                  <Button size="sm" loading={saving.busyKey === 'prefs'} onClick={() => saving.run(handleSaveJobPrefs, 'prefs')}>Save</Button>
                </div>
              </div>
            ) : (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className={fieldLabel}>Notice period</dt>
                  <dd className="mt-1.5 break-words font-medium">{s.noticePeriod || notSet}</dd>
                </div>
                <div>
                  <dt className={fieldLabel}>Work preference</dt>
                  <dd className="mt-1.5 break-words font-medium">{s.workPreference || notSet}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className={fieldLabel}>Why I'm a fit</dt>
                  <dd className="mt-1.5">{s.whyFit ? <ExpandableText text={s.whyFit} /> : notSet}</dd>
                </div>
              </dl>
            )}
          </ProfileSection>
            </TabsContent>
            <TabsContent value="referrals" className="mt-0">
          <ProfileSection
            title="Referral history"
            icon={<FileText className="h-4 w-4 text-primary" />}
            action={<Button variant="ghost" size="sm" className="h-8 text-primary" asChild><Link to="/job-seeker/referrals">View all</Link></Button>}
          >
            {myRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground">No referral requests yet. <Link to="/job-seeker/professionals" className="text-primary hover:underline">Find a professional</Link></p>
            ) : (
              <ul className="divide-y divide-border">
                {myRequests.slice(0, 5).map((r) => {
                  const p = professionals.find((x) => x.id === r.professionalId)
                  if (!p) return null
                  return (
                    <li key={r.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <GAvatar name={p.name} tint={p.gradient} className="h-9 w-9 shrink-0 text-xs" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{r.role}</div>
                        <div className="truncate text-xs text-muted-foreground">via {p.name}, {p.company} &middot; {r.date}</div>
                      </div>
                      <StatusBadge status={r.status} />
                    </li>
                  )
                })}
              </ul>
            )}
          </ProfileSection>
            </TabsContent>
          </Tabs>
        </>}
        rail={<>
          <ProfileSection title="At a glance" action={!editing && <Button variant="ghost" size="sm" className="h-8 text-primary" aria-label="Edit your details" onClick={startEditing}><Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit</Button>}>
            <ProfileFacts items={glance} />
          </ProfileSection>

          <div id="profile-resume" className="scroll-mt-24">
            <ProfileSection
              title="Resume"
              icon={<FileText className="h-4 w-4 text-primary" />}
              action={s.resumeFile && <Button variant="ghost" size="sm" className="h-8 text-destructive" onClick={() => setShowResumeConfirm(true)} aria-label="Delete resume"><Trash2 className="h-3.5 w-3.5" /></Button>}
            >
              {s.resumeFile ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <FileText className="h-8 w-8 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{s.resumeFile.name}</div>
                      <div className="text-xs text-muted-foreground">{s.resumeFile.size} &middot; Uploaded {s.resumeFile.date}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {s.resumeFile.url && <Button variant="secondary" size="sm" onClick={() => setShowResumePreview(true)}>Preview</Button>}
                    <Button variant="secondary" size="sm" onClick={handleDownloadResume}><Download className="mr-1.5 h-3.5 w-3.5" /> Download</Button>
                    <Button variant="ghost" size="sm" disabled={resumeUploading} onClick={() => resumeInputRef.current?.click()}>{resumeUploading ? 'Uploading…' : 'Replace'}</Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">Upload a PDF so professionals can read it before they refer you. Max 10 MB.</p>
                  <Button size="sm" disabled={resumeUploading} onClick={() => resumeInputRef.current?.click()}>
                    <Upload className="mr-1.5 h-3.5 w-3.5" /> {resumeUploading ? 'Uploading…' : 'Upload resume'}
                  </Button>
                </div>
              )}
            </ProfileSection>
          </div>

          <ProfileSection title="Links" action={!editing && editLink('Edit name, headline, location and links', startEditing)}>
            <ul className="space-y-2 text-sm">
              <li>
                {s.links.linkedin
                  ? <a href={profileLink(s.links.linkedin, 'linkedin')} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-primary"><Linkedin className="h-4 w-4 text-[#0A66C2]" /> LinkedIn</a>
                  : <button type="button" onClick={startEditing} className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"><Linkedin className="h-4 w-4" /> Add LinkedIn</button>}
              </li>
              <li>
                {s.links.github
                  ? <a href={profileLink(s.links.github, 'github')} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-primary"><Github className="h-4 w-4" /> GitHub</a>
                  : <button type="button" onClick={startEditing} className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"><Github className="h-4 w-4" /> Add GitHub</button>}
              </li>
              {s.links.website && (
                <li><a href={profileLink(s.links.website, 'web')} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-primary"><Globe className="h-4 w-4" /> Website</a></li>
              )}
            </ul>
          </ProfileSection>

          <ProfileSidebar
            userId={user?.id}
            publicHref={user?.id ? `/job-seekers/${user.id}` : undefined}
            skillsCount={s.skills.length}
            onGo={goToSection}
            profileCompletion={s.profileCompletion}
            resumeFile={s.resumeFile}
            hasExperience={s.experience.length > 0}
            hasEducation={s.education.length > 0}
            headline={s.headline}
          />
        </>}
      />

      <ConfirmDialog
        open={showResumeConfirm}
        onOpenChange={setShowResumeConfirm}
        title="Delete resume?"
        description="This will permanently remove your uploaded resume from your profile."
        confirmLabel="Delete"
        onConfirm={handleDeleteResume}
      />

      {s.resumeFile?.url && (
        <ResumePreview url={s.resumeFile.url} fileName={s.resumeFile.name} open={showResumePreview} onOpenChange={setShowResumePreview} />
      )}
    </ProfilePage>
  )
}
