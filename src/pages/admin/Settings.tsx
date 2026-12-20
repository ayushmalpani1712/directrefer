import { Button, SegmentedTabs, IconButton } from '@/components/ds'
import { useBusy } from '@/hooks/useBusy'
import { useState, useEffect, useCallback } from 'react'
import {
  Shield, Megaphone, ToggleLeft, FileText,
  Briefcase, MessageSquare, Wrench, Plus, Send, Trash2, Award,
  ShieldCheck, Filter,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import {
  fetchPlatformSettings, updatePlatformSetting, announcementTargetSupported,
  fetchAnnouncements, createAnnouncement, deleteAnnouncement, toggleAnnouncement,
  logAdminAction,
  type Announcement,
} from '@/lib/db'
import { TrustBadge } from '@/components/TrustBadge'
import { manualOverrideTrustScore, type TrustTier } from '@/lib/v2/trust-score'
import { supabase } from '@/lib/supabase'
import { screeningTemplates } from '@/data/screeningTemplates'
import { missingTemplateCriteria } from '@/lib/screeningQuestions'

type SettingsTab = 'feature-flags' | 'rate-limits' | 'announcements' | 'trust-scores' | 'gdpr' | 'screening-criteria'

const SETTINGS_TABS: { key: SettingsTab; label: string; icon: typeof Shield }[] = [
  { key: 'feature-flags', label: 'Feature switches', icon: ToggleLeft },
  { key: 'rate-limits', label: 'Rate limits', icon: Shield },
  { key: 'announcements', label: 'Announcements', icon: Megaphone },
  { key: 'trust-scores', label: 'Trust scores', icon: Award },
  { key: 'screening-criteria', label: 'Screening criteria', icon: Filter },
  { key: 'gdpr', label: 'Data requests', icon: ShieldCheck },
]

export default function AdminSettings() {
  const working = useBusy()
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('feature-flags')
  const [settings, setSettings] = useState<Record<string, unknown>>({})
  const [maintenanceMessage, setMaintenanceMessage] = useState('We are currently performing scheduled maintenance. Please check back later.')
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [showNewAnnouncement, setShowNewAnnouncement] = useState(false)
  const [newAnnTitle, setNewAnnTitle] = useState('')
  const [newAnnBody, setNewAnnBody] = useState('')
  const [newAnnType, setNewAnnType] = useState('info')
  const [newAnnTarget, setNewAnnTarget] = useState('all')
  const [targetSupported, setTargetSupported] = useState(false)
  useEffect(() => { void announcementTargetSupported().then(setTargetSupported) }, [])
  const [deleteAnnId, setDeleteAnnId] = useState<string | null>(null)
  const [professionals, setProfessionals] = useState<Array<{ user_id: string; full_name: string; trust_score: number; trust_tier: string; version: number }>>([])
  const [overrideUserId, setOverrideUserId] = useState<string | null>(null)
  const [overrideScore, setOverrideScore] = useState<number>(50)
  const [overrideTier, setOverrideTier] = useState<TrustTier>('provisional')

  const [gdprNoTerms, setGdprNoTerms] = useState<Array<{ id: string; full_name: string; email: string; created_at: string }>>([])
  const [gdprRetention, setGdprRetention] = useState<Array<{ id: string; full_name: string; email: string; data_retention_until: string }>>([])
  const [gdprLoading, setGdprLoading] = useState(false)

  const [screeningCriteria, setScreeningCriteria] = useState<Array<{ id: string; name: string; category: string; is_active: boolean }>>([])
  const [applyingTemplate, setApplyingTemplate] = useState<string | null>(null)
  const [templateJobId, setTemplateJobId] = useState('')
  const [screeningJobs, setScreeningJobs] = useState<Array<{ id: string; title: string }>>([])

  const loadSettings = useCallback(async () => {
    try {
      const s = await fetchPlatformSettings()
      setSettings(s)
      if (s.maintenance_message) setMaintenanceMessage(String(s.maintenance_message))
    } catch {
      toast.error('Failed to load settings')
    }
  }, [])

  const loadAnnouncements = useCallback(async () => {
    try {
      const anns = await fetchAnnouncements()
      setAnnouncements(anns)
    } catch {
      toast.error('Failed to load announcements')
    }
  }, [])

  const loadTrustScores = useCallback(async () => {
    try {
      const { data: trustData } = await supabase
        .from('trust_scores')
        .select('user_id, score, tier, version')

      const userIds = [...new Set((trustData ?? []).map((t) => t.user_id))]
      if (userIds.length === 0) { setProfessionals([]); return }

      const { data: profiles } = await supabase
        .from('users')
        .select('id, full_name')
        .in('id', userIds)

      const nameMap = new Map<string, string>()
      for (const p of profiles ?? []) nameMap.set(p.id, p.full_name)

      setProfessionals(
        (trustData ?? []).map((t) => ({
          user_id: t.user_id,
          full_name: nameMap.get(t.user_id) ?? 'Unknown',
          trust_score: t.score,
          trust_tier: t.tier,
          version: t.version,
        }))
      )
    } catch {
      toast.error('Failed to load trust scores')
    }
  }, [])

  const loadGdprData = useCallback(async () => {
    setGdprLoading(true)
    try {
      const [noTermsRes, retentionRes] = await Promise.all([
        supabase
          .from('admin_users')
          .select('id, full_name, email, created_at')
          .is('terms_accepted_at', null)
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('admin_users')
          .select('id, full_name, email, data_retention_until')
          .not('data_retention_until', 'is', null)
          .order('data_retention_until', { ascending: true })
          .limit(100),
      ])

      setGdprNoTerms(noTermsRes.data ?? [])

      const now30 = new Date(Date.now() + 30 * 86_400_000)
      setGdprRetention(
        (retentionRes.data ?? []).filter(
          (u) => new Date(u.data_retention_until) < now30
        )
      )
    } catch {
      toast.error('Failed to load consent data')
    }
    setGdprLoading(false)
  }, [])

  const loadScreeningData = useCallback(async () => {
    try {
      const [criteriaRes, jobsRes] = await Promise.all([
        supabase
          .from('screening_criteria')
          .select('id, name, category, is_active')
          .order('created_at', { ascending: false }),
        supabase
          .from('jobs')
          .select('id, title')
          .order('created_at', { ascending: false }),
      ])
      setScreeningCriteria(criteriaRes.data ?? [])
      setScreeningJobs(jobsRes.data ?? [])
    } catch {
      toast.error('Failed to load screening data')
    }
  }, [])

  const handleApplyTemplate = async (templateId: string) => {
    const template = screeningTemplates.find(t => t.id === templateId)
    if (!template) return
    try {
      const jobId = templateJobId || null
      const { data: existing, error: existingError } = await supabase
        .from('screening_criteria')
        .select('name, criterion_type, job_id')
        .eq('is_active', true)
      if (existingError) throw existingError
      const toAdd = missingTemplateCriteria(template.criteria, existing ?? [], jobId)
      if (toAdd.length === 0) {
        toast.info(`"${template.name}" is already applied here. Nothing was added.`)
        setApplyingTemplate(null)
        setTemplateJobId('')
        return
      }
      const inserts = toAdd.map(c => ({
        name: c.name,
        category: c.category,
        criterion_type: c.criterion_type,
        criterion_key: c.criterion_key,
        criterion_value: c.criterion_value,
        weight: c.weight,
        job_id: jobId,
        is_active: true,
      }))
      const { error } = await supabase.from('screening_criteria').insert(inserts)
      if (error) throw error
      toast.success(`Applied "${template.name}" template`)
      logAdminAction('applied_screening_template', undefined, { template: template.name, job_id: templateJobId })
      setApplyingTemplate(null)
      setTemplateJobId('')
      loadScreeningData()
    } catch (err) {
      console.error('Failed to apply template:', err)
      toast.error('Failed to apply template')
    }
  }

  const handleExportUserData = async (userId: string, email: string) => {
    try {
      const [userRes, proRes, seekerRes, recRes, refsRes] = await Promise.all([
        supabase.from('admin_users').select('*').eq('id', userId).single(),
        supabase.from('profiles_professional').select('*').eq('user_id', userId).maybeSingle(),
        supabase.from('admin_job_seekers').select('*').eq('user_id', userId).maybeSingle(),
        supabase.from('profiles_recruiter').select('*').eq('user_id', userId).maybeSingle(),
        supabase.from('referrals').select('*').or(`requester_id.eq.${userId},professional_id.eq.${userId}`),
      ])

      const exportData = {
        user: userRes.data,
        professional_profile: proRes.data,
        job_seeker_profile: seekerRes.data,
        recruiter_profile: recRes.data,
        referrals: refsRes.data,
        exported_at: new Date().toISOString(),
      }

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `gdpr-export-${email || userId}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('User data exported')
      logAdminAction('gdpr_data_export', userId, { email })
    } catch {
      toast.error('Failed to export user data')
    }
  }

  const handleRequestDeletion = async (userId: string) => {
    try {
      const { error } = await supabase
        .from('users')
        .update({ data_retention_until: new Date().toISOString() })
        .eq('id', userId)
      if (error) {
        toast.error('Failed to request deletion')
        return
      }
      toast.success('Deletion request recorded')
      logAdminAction('gdpr_deletion_request', userId)
      loadGdprData()
    } catch {
      toast.error('Failed to request deletion')
    }
  }

  useEffect(() => {
    if (settingsTab === 'feature-flags') loadSettings()
    if (settingsTab === 'announcements') loadAnnouncements()
    if (settingsTab === 'trust-scores') loadTrustScores()
    if (settingsTab === 'gdpr') loadGdprData()
    if (settingsTab === 'screening-criteria') loadScreeningData()
  }, [settingsTab, loadSettings, loadAnnouncements, loadTrustScores, loadGdprData, loadScreeningData])

  const handleSaveSetting = async (key: string, value: unknown) => {
    const ok = await updatePlatformSetting(key, value)
    if (ok) {
      setSettings((prev) => ({ ...prev, [key]: value }))
      toast.success('Setting saved')
      logAdminAction(`updated_setting_${key}`, undefined, { key, value })
    } else {
      toast.error('Failed to save setting')
    }
  }

  const handleCreateAnnouncement = async () => {
    if (!newAnnTitle.trim() || !newAnnBody.trim()) {
      toast.error('Title and body are required')
      return
    }
    const ok = await createAnnouncement(newAnnTitle, newAnnBody, newAnnType, undefined, newAnnTarget)
    if (ok) {
      toast.success('Announcement created')
      logAdminAction('created_announcement', undefined, { title: newAnnTitle, target: newAnnTarget })
      setNewAnnTitle('')
      setNewAnnBody('')
      setNewAnnType('info')
      setNewAnnTarget('all')
      setShowNewAnnouncement(false)
      loadAnnouncements()
    } else {
      toast.error('Failed to create announcement')
    }
  }

  const handleDeleteAnnouncement = async () => {
    if (!deleteAnnId) return
    try {
      const ok = await deleteAnnouncement(deleteAnnId)
      if (!ok) { toast.error('Failed to delete announcement'); setDeleteAnnId(null); return }
      setAnnouncements((prev) => prev.filter((a) => a.id !== deleteAnnId))
      toast.success('Announcement deleted')
      logAdminAction('deleted_announcement', deleteAnnId)
    } catch {
      toast.error('Failed to delete announcement')
    }
    setDeleteAnnId(null)
  }

  const handleToggleAnnouncement = async (id: string, active: boolean) => {
    try {
      const ok = await toggleAnnouncement(id, active)
      if (!ok) { toast.error('Failed to update announcement'); return }
      setAnnouncements((prev) => prev.map((a) => a.id === id ? { ...a, is_active: active } : a))
      toast.success(active ? 'Announcement activated' : 'Announcement deactivated')
    } catch {
      toast.error('Failed to update announcement')
    }
  }

  const handleOverrideTrustScore = async (userId: string) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { toast.error('Not authenticated'); return }
    const ok = await manualOverrideTrustScore(userId, overrideScore, overrideTier, user.id)
    if (ok) {
      toast.success('Trust score overridden')
      logAdminAction('manual_trust_override', userId, { score: overrideScore, tier: overrideTier })
      setOverrideUserId(null)
      loadTrustScores()
    } else {
      toast.error('Failed to override trust score')
    }
  }

  const getFlagColor = (type: string) => {
    switch (type) {
      case 'info': return 'border border-primary/30 bg-transparent text-primary'
      case 'warning': return 'border border-warning/40 bg-transparent text-warning'
      case 'maintenance': return 'border border-destructive/30 bg-transparent text-destructive'
      case 'update': return 'border border-success/30 bg-transparent text-success'
      default: return 'border border-border bg-transparent text-muted-foreground'
    }
  }

  return (
    <div className="space-y-4">
      <SegmentedTabs
        label="Settings sections"
        className="flex-wrap overflow-visible"
        tabs={SETTINGS_TABS}
        value={settingsTab}
        onChange={setSettingsTab}
      />

      {settingsTab === 'feature-flags' && (
        <div className="space-y-4">
          <h3 className="text-sm font-semibold">Turn parts of the platform on or off</h3>
          {[
            { key: 'maintenance_mode', label: 'Maintenance mode', desc: 'Signed-in users who aren’t admins see a maintenance screen. Public pages stay up.', icon: Wrench, destructive: true },
            { key: 'referral_requests_enabled', label: 'Referral requests', desc: 'When off, the request form shows a notice and can’t be sent.', icon: FileText },
            { key: 'job_postings_enabled', label: 'Job postings', desc: 'When off, recruiters see a notice and can’t post new jobs.', icon: Briefcase },
            { key: 'messaging_enabled', label: 'Messaging', desc: 'When off, conversations are read-only.', icon: MessageSquare },
          ].map((f) => (
            <Card key={f.key} className={`${f.destructive && settings[f.key] === true ? 'border-destructive/40' : ''}`}>
              <CardContent className="flex items-center gap-4 p-4">
                <f.icon className={`h-5 w-5 shrink-0 ${f.destructive && settings[f.key] === true ? 'text-destructive' : 'text-primary'}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">{f.label}</div>
                  <div className="text-xs text-muted-foreground">{f.desc}</div>
                  {f.key === 'maintenance_mode' && settings[f.key] === true && (
                    <div className="mt-2">
                      <input
                        type="text"
                        value={maintenanceMessage}
                        onChange={(e) => setMaintenanceMessage(e.target.value)}
                        onBlur={() => handleSaveSetting('maintenance_message', maintenanceMessage)}
                        placeholder="Message shown to users during maintenance"
                        className="w-full max-w-md rounded-full border border-destructive/30 bg-background px-4 py-1.5 text-xs"
                      />
                    </div>
                  )}
                </div>
                <Switch
                  checked={f.key in settings ? settings[f.key] !== false : false}
                  onCheckedChange={(v) => handleSaveSetting(f.key, v)}
                  aria-label={f.label}
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {settingsTab === 'rate-limits' && (
        <Card className="">
          <CardHeader><CardTitle className="text-base">Referral rate limits</CardTitle></CardHeader>
          <CardContent className="pt-2">
            <p className="text-sm text-muted-foreground">Referral requests: 10 per hour, 30 per day per person (set in the database).</p>
          </CardContent>
        </Card>
      )}

      {settingsTab === 'announcements' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">{announcements.length} announcements</h3>
            <Button size="sm" onClick={() => setShowNewAnnouncement(!showNewAnnouncement)}>
              <Plus className="mr-1 h-3.5 w-3.5" />New announcement
            </Button>
          </div>

          {showNewAnnouncement && (
            <Card className="border-primary/20">
              <CardHeader><CardTitle className="text-base">New announcement</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <input type="text" placeholder="Title" value={newAnnTitle} onChange={(e) => setNewAnnTitle(e.target.value)} className="w-full rounded-full border border-border bg-background px-4 py-2 text-sm" />
                <textarea placeholder="Message" value={newAnnBody} onChange={(e) => setNewAnnBody(e.target.value)} rows={3} className="w-full rounded-2xl border border-border bg-background px-4 py-2 text-sm resize-none" />
                <div className="flex flex-wrap items-center gap-3">
                  <select value={newAnnType} onChange={(e) => setNewAnnType(e.target.value)} className="rounded-full border border-border bg-background px-4 py-2 text-sm">
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="update">Update</option>
                  </select>
                  <select value={newAnnTarget} onChange={(e) => setNewAnnTarget(e.target.value)} className="rounded-full border border-border bg-background px-4 py-2 text-sm">
                    <option value="all">All users</option>
                    <option value="student" disabled={!targetSupported}>Job seekers only</option>
                    <option value="professional" disabled={!targetSupported}>Professionals only</option>
                    <option value="recruiter" disabled={!targetSupported}>Recruiters only</option>
                  </select>
                  {!targetSupported && <span className="text-xs text-muted-foreground">Role targeting needs database migration 62.</span>}
                  <Button variant="secondary" size="sm" className="ml-auto" onClick={() => setShowNewAnnouncement(false)}>Cancel</Button>
                  <Button size="sm" loading={working.busyKey === 'publish'} onClick={() => working.run(handleCreateAnnouncement, 'publish')}><Send className="mr-1 h-3.5 w-3.5" />Publish</Button>
                </div>
              </CardContent>
            </Card>
          )}

          {announcements.length === 0 ? (
            <Card className=""><CardContent className="flex items-center justify-center p-8"><p className="text-sm text-muted-foreground">No announcements yet</p></CardContent></Card>
          ) : (
            announcements.map((a) => (
              <Card key={a.id} className="">
                <CardContent className="flex items-center gap-4 p-4">
                  <Megaphone className="h-5 w-5 text-muted-foreground shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{a.title}</span>
                      <Badge className={getFlagColor(a.type)}>{a.type}</Badge>
                      {!a.is_active && <Badge variant="outline">Inactive</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{a.content}</p>
                    <div className="text-xs text-muted-foreground mt-1">{new Date(a.created_at).toLocaleDateString()}</div>
                  </div>
                    <Switch checked={a.is_active} onCheckedChange={(v) => handleToggleAnnouncement(a.id, v)} aria-label={`Show announcement: ${a.title}`} />
                  <IconButton label={`Delete announcement: ${a.title}`} variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteAnnId(a.id)}><Trash2 className="h-3.5 w-3.5" /></IconButton>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {settingsTab === 'trust-scores' && (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Award className="h-4 w-4 text-primary" /> Trust scores</CardTitle></CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-muted-foreground">View and manually override professional trust scores.</p>
              {professionals.length === 0 ? (
                <p className="text-sm text-muted-foreground">No professionals with trust scores found.</p>
              ) : (
                <div className="space-y-3">
                  {professionals.map((pro) => (
                    <div key={pro.user_id} className="flex items-center justify-between rounded-xl border border-border p-4">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">{pro.full_name}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-muted-foreground">Score: {pro.trust_score}</span>
                          <TrustBadge tier={pro.trust_tier as TrustTier} score={pro.trust_score} showScore />
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setOverrideUserId(pro.user_id)
                          setOverrideScore(pro.trust_score)
                          setOverrideTier(pro.trust_tier as TrustTier)
                        }}
                      >
                        Override
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {overrideUserId && (
            <Card className="border-primary/20">
              <CardHeader><CardTitle className="text-base">Override trust score</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Editing: {professionals.find((p) => p.user_id === overrideUserId)?.full_name}
                </p>
                <div className="flex items-center gap-4">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Score (0-100)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={overrideScore}
                      onChange={(e) => {
                        const v = Number(e.target.value)
                        setOverrideScore(v)
                        if (v >= 80) setOverrideTier('verified')
                        else if (v >= 50) setOverrideTier('provisional')
                        else setOverrideTier('unverified')
                      }}
                      className="w-24 rounded-full border border-border bg-background px-4 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground mb-1 block">Tier</label>
                    <select
                      value={overrideTier}
                      onChange={(e) => setOverrideTier(e.target.value as TrustTier)}
                      className="rounded-full border border-border bg-background px-4 py-2 text-sm"
                    >
                      <option value="verified">Verified</option>
                      <option value="provisional">Provisional</option>
                      <option value="unverified">Unverified</option>
                    </select>
                  </div>
                  <div className="mt-5">
                    <TrustBadge tier={overrideTier} score={overrideScore} showScore />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setOverrideUserId(null)}>Cancel</Button>
                  <Button size="sm" loading={working.busyKey === 'override'} onClick={() => working.run(() => handleOverrideTrustScore(overrideUserId), 'override')}>Save override</Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {settingsTab === 'screening-criteria' && (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Filter className="h-4 w-4 text-primary" /> Screening criteria templates</CardTitle></CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-muted-foreground">Apply predefined screening criteria sets to jobs. Choose a template and optionally assign it to a specific job.</p>
              <div className="space-y-3">
                {screeningTemplates.map((template) => (
                  <div key={template.id} className="flex items-center justify-between rounded-xl border border-border p-4">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold">{template.name}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{template.description}</div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {template.criteria.map((c, i) => (
                          <Badge key={i} variant="outline" className="text-xs">{c.name} ({c.weight}%)</Badge>
                        ))}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setApplyingTemplate(template.id)}
                    >
                      Use template
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {applyingTemplate && (
            <Card className="border-primary/20">
              <CardHeader><CardTitle className="text-base">Apply template</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Applying: {screeningTemplates.find(t => t.id === applyingTemplate)?.name}
                </p>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">Assign to job (optional)</label>
                  <select
                    value={templateJobId}
                    onChange={(e) => setTemplateJobId(e.target.value)}
                    className="w-full max-w-md rounded-full border border-border bg-background px-4 py-2 text-sm"
                  >
                    <option value="">All jobs (global criteria)</option>
                    {screeningJobs.map((j) => (
                      <option key={j.id} value={j.id}>{j.title}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => { setApplyingTemplate(null); setTemplateJobId('') }}>Cancel</Button>
                  <Button size="sm" loading={working.busyKey === 'template'} onClick={() => working.run(() => handleApplyTemplate(applyingTemplate), 'template')}>Apply template</Button>
                </div>
              </CardContent>
            </Card>
          )}

          {screeningCriteria.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-base">Existing criteria ({screeningCriteria.length})</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {screeningCriteria.map((c) => (
                    <div key={c.id} className="flex items-center justify-between rounded-xl border border-border p-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{c.name}</div>
                        <div className="text-xs text-muted-foreground">
                          Category: {c.category} · Global
                        </div>
                      </div>
                      <Badge variant="outline" className={c.is_active ? 'border-success/30 bg-success/10 text-success' : 'text-muted-foreground'}>
                        {c.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {settingsTab === 'gdpr' && (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-4 w-4 text-primary" /> Consent and data retention</CardTitle></CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-muted-foreground">Monitor user consent status and data retention compliance.</p>
              {gdprLoading ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : (
                <div className="space-y-6">
                  <div>
                    <h4 className="text-sm font-semibold mb-2">Users without accepted terms ({gdprNoTerms.length})</h4>
                    {gdprNoTerms.length === 0 ? (
                      <p className="text-xs text-muted-foreground">All users have accepted terms.</p>
                    ) : (
                      <div className="space-y-2">
                        {gdprNoTerms.map((u) => (
                          <div key={u.id} className="flex items-center justify-between rounded-xl border border-border p-3">
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium">{u.full_name}</div>
                              <div className="text-xs text-muted-foreground">{u.email} · Joined {new Date(u.created_at).toLocaleDateString()}</div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button variant="ghost" size="sm" loading={working.busyKey === `export:${u.id}`} disabled={working.busy} onClick={() => working.run(() => handleExportUserData(u.id, u.email), `export:${u.id}`)}>
                                Export data
                              </Button>
                              <Button variant="ghost" size="sm" className="text-destructive" loading={working.busyKey === `delete:${u.id}`} disabled={working.busy} onClick={() => working.run(() => handleRequestDeletion(u.id), `delete:${u.id}`)}>
                                Request deletion
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="text-sm font-semibold mb-2">Data retention approaching ({gdprRetention.length})</h4>
                    <p className="text-xs text-muted-foreground mb-2">Users whose data retention expires within 30 days.</p>
                    {gdprRetention.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No users with upcoming data retention deadlines.</p>
                    ) : (
                      <div className="space-y-2">
                        {gdprRetention.map((u) => (
                          <div key={u.id} className="flex items-center justify-between rounded-xl border border-border p-3">
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium">{u.full_name}</div>
                              <div className="text-xs text-muted-foreground">
                                {u.email} · Retention expires {new Date(u.data_retention_until).toLocaleDateString()}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button variant="ghost" size="sm" loading={working.busyKey === `export:${u.id}`} disabled={working.busy} onClick={() => working.run(() => handleExportUserData(u.id, u.email), `export:${u.id}`)}>
                                Export data
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmDialog open={deleteAnnId !== null} onOpenChange={(o) => { if (!o) setDeleteAnnId(null) }} title="Delete announcement" description="This will permanently delete this announcement." confirmLabel="Delete" onConfirm={handleDeleteAnnouncement} />
    </div>
  )
}
