import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import {
  BadgeCheck, Bell, Building2, Check, ChevronRight, CreditCard, FileImage, Globe, KeyRound, Laptop, Lock, Mail, Monitor, Palette,
  Repeat2, ShieldCheck, Trash2, Upload, User, X, Zap, Loader2, Download,
} from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import { storedFileLink } from '@/lib/fileUrl'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { MigrationReadiness } from '@/components/MigrationReadiness'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { supabase } from '@/lib/supabase'
import { fetchMyPrivateProfile } from '@/lib/privateFields'
import { isPwnedPassword } from '@/lib/hibp'
import { checkPasswordReuse, recordPasswordHistory } from '@/lib/passwordHistory'
import { cn } from '@/lib/utils'
import { hideCompanySupported } from '@/lib/db'
import { PushToggle } from '@/components/settings/PushToggle'
import { PageHeader } from '@/components/ds'
import { toDbRole } from '@/data/constants'

interface Session {
  id: string
  device: string
  isCurrent: boolean
}

const ID_CARD_EXTENSIONS: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/webp': 'webp', 'application/pdf': 'pdf' }

function useVerification() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [otpSent, setOtpSent] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [workEmail, setWorkEmail] = useState('')
  const [idCardFile, setIdCardFile] = useState<File | null>(null)
  const [idCardPreview, setIdCardPreview] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState('email_otp')
  const [status, setStatus] = useState({
    professionalVerified: false,
    recruiterVerified: false,
    workEmailVerified: false,
    workEmail: null as string | null,
    workVerificationMethod: null as string | null,
    idCardUrl: null as string | null,
    hasPendingRequest: false,
  })

  const fetchStatus = useCallback(async () => {
    if (!user) return
    try {
      const { data } = await supabase
        .from('users')
        .select('professional_verified, recruiter_verified, work_email_verified, work_verification_method')
        .eq('id', user.id)
        .maybeSingle()
        .then(async (r) => {
          const own = (await fetchMyPrivateProfile())?.account
          return { ...r, data: r.data ? { ...r.data, work_email: (own?.work_email as string | null) ?? null, id_card_url: (own?.id_card_url as string | null) ?? null } : r.data }
        })
      if (!data) {
        setStatus({
          professionalVerified: false, recruiterVerified: false, workEmailVerified: false,
          workEmail: null, workVerificationMethod: null, idCardUrl: null, hasPendingRequest: false,
        })
        return
      }
      const { count } = await supabase
        .from('verification_requests')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('status', 'pending')
      setStatus({
        professionalVerified: data.professional_verified ?? false,
        recruiterVerified: data.recruiter_verified ?? false,
        workEmailVerified: data.work_email_verified ?? false,
        workEmail: data.work_email ?? null,
        workVerificationMethod: data.work_verification_method ?? null,
        idCardUrl: data.id_card_url ?? null,
        hasPendingRequest: (count ?? 0) > 0,
      })
    } catch (err) {
      console.error('Failed to fetch verification status:', err)
    }
  }, [user])

  useEffect(() => { fetchStatus() }, [fetchStatus])

  const sendOtp = useCallback(async (email: string) => {
    if (!user) return { error: 'Not authenticated' }
    setLoading(true)
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const token = sessionData.session?.access_token
      if (!token) return { error: 'Your session expired. Sign in again.' }
      const res = await fetch('/api/work-email-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ email }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) return { error: body?.error || 'We could not send the code. Try again.' }
      setOtpSent(true)
      setWorkEmail(email)
      return { success: true, message: body?.message as string | undefined }
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Failed to send OTP' }
    } finally {
      setLoading(false)
    }
  }, [user])

  const verifyOtp = useCallback(async (code: string) => {
    if (!user) return { error: 'Not authenticated' }
    setLoading(true)
    try {
      const { data, error } = await supabase.rpc('verify_work_email_otp', { p_user_id: user.id, p_code: code })
      if (error) throw error
      return data?.success
        ? (setOtpSent(false), setOtpCode(''), setWorkEmail(''), await fetchStatus(), { success: true, message: data.message })
        : { error: data?.message || 'Verification failed' }
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Verification failed' }
    } finally {
      setLoading(false)
    }
  }, [user, fetchStatus])

  const uploadIdCard = useCallback(async (file: File) => {
    if (!user) return { error: 'Not authenticated' }
    setLoading(true)
    try {
      const ext = ID_CARD_EXTENSIONS[file.type]
      if (!ext) return { error: 'Only PNG, JPG, WebP, or PDF files are allowed.' }
      if (file.size > 10 * 1024 * 1024) return { error: 'File must be under 10MB.' }
      const path = `${user.id}/id-card-${Date.now()}.${ext}`
      const { error: uploadError } = await supabase.storage
        .from('id-cards')
        .upload(path, file, { contentType: file.type, upsert: false })
      if (uploadError) throw uploadError
      const { error: insertError } = await supabase
        .from('verification_requests')
        .insert({ user_id: user.id, request_type: 'id_card', id_card_url: storedFileLink('id-cards', path), status: 'pending' })
      if (insertError) throw insertError
      await fetchStatus()
      return { success: true, message: 'ID card submitted for review. You will be notified once approved.' }
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Upload failed' }
    } finally {
      setLoading(false)
    }
  }, [user, fetchStatus])

  const reset = useCallback(() => {
    setLoading(false)
    setOtpSent(false)
    setOtpCode('')
    setWorkEmail('')
    setIdCardFile(null)
    setIdCardPreview(null)
  }, [])

  return {
    loading, otpSent, otpCode, setOtpCode, workEmail, setWorkEmail,
    idCardFile, setIdCardFile, idCardPreview, setIdCardPreview,
    activeTab, setActiveTab, status, fetchStatus, sendOtp, verifyOtp, uploadIdCard, reset,
  }
}

function VerificationModal({
  open,
  onOpenChange,
  defaultTab = 'email_otp',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultTab?: string
}) {
  const {
    loading, otpSent, otpCode, setOtpCode, idCardFile, setIdCardFile,
    idCardPreview, setIdCardPreview, activeTab, setActiveTab,
    status, fetchStatus, sendOtp, verifyOtp, uploadIdCard, reset,
  } = useVerification()

  const [email, setEmail] = useState('')
  const [message, setMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (open) {
      fetchStatus()
      setActiveTab(defaultTab)
      reset()
      setMessage(null)
      setEmail('')
    }
  }, [open, defaultTab, fetchStatus, setActiveTab, reset])

  const handleSendOtp = async () => {
    if (!email || !email.includes('@')) {
      setMessage({ type: 'error', message: 'Please enter a valid email address.' })
      return
    }
    const result = await sendOtp(email)
    if (result.error) {
      setMessage({ type: 'error', message: result.error })
    } else {
      setMessage({ type: 'success', message: result.message || 'Code sent. Check your work inbox.' })
    }
  }

  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.length !== 6) {
      setMessage({ type: 'error', message: 'Please enter the 6-digit code.' })
      return
    }
    const result = await verifyOtp(otpCode)
    if (result.error) {
      setMessage({ type: 'error', message: result.error })
    } else {
      setMessage({ type: 'success', message: result.message || 'Verified!' })
      toast.success('Work email verified! Your profile is now verified.')
      setTimeout(() => onOpenChange(false), 1500)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/pdf'].includes(file.type)) {
      setMessage({ type: 'error', message: 'Only PNG, JPG, WebP, or PDF files are allowed.' })
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setMessage({ type: 'error', message: 'File must be under 10MB.' })
      return
    }
    setIdCardFile(file)
    const reader = new FileReader()
    reader.onload = (ev) => setIdCardPreview(ev.target?.result as string)
    reader.readAsDataURL(file)
  }

  const handleSubmitId = async () => {
    if (!idCardFile) {
      setMessage({ type: 'error', message: 'Please select an ID card file.' })
      return
    }
    const result = await uploadIdCard(idCardFile)
    if (result.error) {
      setMessage({ type: 'error', message: result.error })
    } else {
      setMessage({ type: 'success', message: result.message || 'Submitted!' })
      toast.success('ID card submitted for review.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg gap-0 p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Building2 className="h-5 w-5 text-primary" /> Verify Work Identity
          </DialogTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Optional — verify your corporate email or employee ID to earn a verified badge on your profile.
          </p>
        </DialogHeader>

        {status.professionalVerified && (
          <div className="mx-6 mb-4 flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
            <BadgeCheck className="h-5 w-5 text-emerald-500" />
            <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">Professional workspace verified</span>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={(tab) => { setActiveTab(tab); setMessage(null); reset() }} className="w-full">
          <TabsList className="mx-6 grid w-auto grid-cols-2">
            <TabsTrigger value="email_otp" className="gap-1.5"><Mail className="h-3.5 w-3.5" /> Corporate Email</TabsTrigger>
            <TabsTrigger value="id_card" className="gap-1.5"><FileImage className="h-3.5 w-3.5" /> Company ID Card</TabsTrigger>
          </TabsList>

          <TabsContent value="email_otp" className="px-6 pb-6 pt-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="work-email">Official work email</Label>
                <div className="flex gap-2">
                  <Input id="work-email" type="email" placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={otpSent || loading} className="flex-1" />
                  <Button variant="outline" onClick={handleSendOtp} disabled={otpSent || loading || !email} className="shrink-0">
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send OTP'}
                  </Button>
                </div>
                {status.workEmail && !otpSent && (
                  <p className="text-xs text-muted-foreground">Previously verified: {status.workEmail}</p>
                )}
              </div>

              <AnimatePresence>
                {otpSent && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-2">
                    <Label htmlFor="otp-code">Enter 6-digit code</Label>
                    <div className="flex gap-2">
                      <Input id="otp-code" type="text" inputMode="numeric" maxLength={6} placeholder="000000" value={otpCode} onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))} disabled={loading} className="flex-1 font-mono text-lg tracking-[0.3em] text-center" />
                      <Button onClick={handleVerifyOtp} disabled={loading || otpCode.length !== 6} className="shrink-0">
                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Check className="mr-1.5 h-4 w-4" /> Verify</>}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">Code expires in 10 minutes. Check your work inbox, including spam.</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </TabsContent>

          <TabsContent value="id_card" className="px-6 pb-6 pt-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Upload corporate ID badge or employee badge</Label>
                <div className={cn('relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 transition-colors', idCardFile ? 'border-primary/40 bg-primary/5' : 'border-muted-foreground/20 hover:border-muted-foreground/40 cursor-pointer')} onClick={() => !idCardFile && fileInputRef.current?.click()}>
                  <input ref={fileInputRef} type="file" accept="image/*,.pdf" className="hidden" onChange={handleFileChange} />
                  {idCardPreview ? (
                    <div className="relative w-full">
                      {idCardFile?.type === 'application/pdf' ? (
                        <div className="flex h-32 items-center justify-center rounded-lg bg-muted">
                          <FileImage className="h-8 w-8 text-muted-foreground" />
                          <span className="ml-2 text-sm text-muted-foreground">{idCardFile.name}</span>
                        </div>
                      ) : (
                        <img src={idCardPreview} alt="ID Preview" className="mx-auto max-h-40 max-w-full h-auto rounded-lg object-contain" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} />
                      )}
                      <button onClick={(e) => { e.stopPropagation(); setIdCardFile(null); setIdCardPreview(null) }} className="absolute -right-2 -top-2 rounded-full bg-background p-1 shadow-md hover:bg-muted">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <Upload className="h-8 w-8 text-muted-foreground" />
                      <p className="mt-2 text-sm text-muted-foreground">Click to upload or drag and drop</p>
                      <p className="mt-1 text-xs text-muted-foreground">PNG, JPG, or PDF — Max 10MB</p>
                    </>
                  )}
                </div>
              </div>
              <Button onClick={handleSubmitId} disabled={loading || !idCardFile} className="w-full">
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                Submit ID for Verification
              </Button>
              <p className="text-xs text-muted-foreground text-center">Submissions are reviewed by our team within 24-48 hours.</p>
            </div>
          </TabsContent>
        </Tabs>

        <AnimatePresence>
          {message && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={cn('mx-6 mb-6 flex items-center gap-2 rounded-lg px-4 py-3 text-sm', message.type === 'success' ? 'border border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400' : 'border border-rose-500/20 bg-rose-500/5 text-rose-600 dark:text-rose-400')}>
              {message.type === 'success' ? <ShieldCheck className="h-4 w-4 shrink-0" /> : <X className="h-4 w-4 shrink-0" />}
              {message.message}
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  )
}

function Row({ title, desc, children, showChevron }: { title: string; desc?: string; children: React.ReactNode; showChevron?: boolean }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-4 py-3.5 sm:py-4">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{title}</div>
        {desc && <div className="mt-0.5 text-xs text-muted-foreground">{desc}</div>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {children}
        {showChevron && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
      </div>
    </div>
  )
}

export default function Settings() {
  const { role, logout } = useApp()
  const { signOut, user } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') || 'workspace'
  const setActiveTab = (t: string) => setSearchParams({ tab: t }, { replace: true })
  const [sessions, setSessions] = useState<Session[]>([])
  const [currentPassword, setCurrentPassword] = useState('')
  const [setLinkSending, setSetLinkSending] = useState(false)
  const hasPasswordLogin = !user || (user.identities ?? []).length === 0 || (user.identities ?? []).some((i) => i.provider === 'email')
  const sendSetPasswordLink = async () => {
    if (!user?.email) return
    setSetLinkSending(true)
    try {
      const res = await fetch('/api/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: user.email }) })
      if (res.status === 429) toast.error('Too many requests. Please try again later.')
      else if (!res.ok) toast.error('Couldn’t send the link. Try again.')
      else toast.success(`Link sent to ${user.email}. Check your inbox.`)
    } catch {
      toast.error('Couldn’t send the link. Try again.')
    } finally {
      setSetLinkSending(false)
    }
  }
  const [newPassword, setNewPassword] = useState('')
  const [confirmNew, setConfirmNew] = useState('')
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [notifPrefs, setNotifPrefs] = useState({
    referral_updates: true, new_messages: true, profile_views: true,
    completion_reminders: true, product_announcements: false, weekly_digest: false, email_opt_out: false,
    referral_emails: true, reminder_emails: true,
    notification_sound: true,
  })

  useEffect(() => {
    if (!user) return
    const loadPrefs = async () => {
      const { data } = await supabase
        .from('notification_preferences')
        .select('type, channel, enabled')
        .eq('user_id', user.id)
      if (!data) return
      const map: Record<string, boolean> = {}
      for (const row of data) {
        if (row.channel === 'in_app') {
          if (row.type === 'referral_update') map.referral_updates = row.enabled
          if (row.type === 'message') map.new_messages = row.enabled
          if (row.type === 'profile_view') map.profile_views = row.enabled
          if (row.type === 'completion_reminder') map.completion_reminders = row.enabled
        }
        if (row.channel === 'email') {
          if (row.type === 'product_announcement') map.product_announcements = row.enabled
          if (row.type === 'weekly_digest') map.weekly_digest = row.enabled
          if (row.type === 'all_email') map.email_opt_out = !row.enabled
          if (row.type === 'referral_update') map.referral_emails = row.enabled
          if (row.type === 'referral_reminder') map.reminder_emails = row.enabled
        }
      }
      setNotifPrefs((prev) => ({ ...prev, ...map }))
      const sound = localStorage.getItem('dr_notif_prefs_sound')
      if (sound !== null) setNotifPrefs((prev) => ({ ...prev, notification_sound: sound === 'true' }))
    }
    loadPrefs()
  }, [user])

  const [privacy, setPrivacy] = useState({
    public_profile: true, show_salary: false, activity_status: true, search_indexing: false,
  })
  const [language, setLanguage] = useState('en')
  const [timezone, setTimezone] = useState('ist')
  const [hideCompany, setHideCompany] = useState(false)
  const [hideCompanyReady, setHideCompanyReady] = useState(false)

  useEffect(() => {
    if (role !== 'professional' || !user) return
    let alive = true
    void hideCompanySupported().then(async (ok) => {
      if (!ok || !alive) return
      const { data } = await supabase
        .from('profiles_professional')
        .select('hide_company')
        .eq('user_id', user.id)
        .maybeSingle()
      if (alive) {
        setHideCompany(!!data?.hide_company)
        setHideCompanyReady(true)
      }
    })
    return () => {
      alive = false
    }
  }, [role, user])

  const handleHideCompanyChange = async (v: boolean) => {
    if (!user) return
    setHideCompany(v)
    const { error } = await supabase
      .from('profiles_professional')
      .update({ hide_company: v })
      .eq('user_id', user.id)
    if (error) {
      setHideCompany(!v)
      toast.error('Couldn’t save that setting. Please try again.')
    } else {
      toast.success(v ? 'Company hidden from search and public views' : 'Company visible again')
    }
  }

  useEffect(() => {
    try {
      const priv = localStorage.getItem('dr_privacy_settings')
      if (priv) setPrivacy((prev) => ({ ...prev, ...JSON.parse(priv) }))
      const lang = localStorage.getItem('dr_language')
      if (lang) setLanguage(lang)
      const tz = localStorage.getItem('dr_timezone')
      if (tz) setTimezone(tz)
    } catch (e) {
      console.error('Failed to load settings from localStorage:', e)
    }
  }, [])

  const saveSettings = async (patch: Record<string, unknown>) => {
    try {
      if ('privacy_settings' in patch) localStorage.setItem('dr_privacy_settings', JSON.stringify(patch.privacy_settings))
      if ('language' in patch) localStorage.setItem('dr_language', String(patch.language))
      if ('timezone' in patch) localStorage.setItem('dr_timezone', String(patch.timezone))
      toast.success('Settings saved')
    } catch (err) {
      console.error('Settings save failed:', err)
      toast.error('Failed to save settings')
    }
  }

  const upsertNotifPref = async (type: string, channel: string, enabled: boolean): Promise<boolean> => {
    if (!user) return false
    const { error } = await supabase
      .from('notification_preferences')
      .upsert({ user_id: user.id, type, channel, enabled }, { onConflict: 'user_id,type,channel' })
    if (error) console.error('Notification preference save failed:', error.message)
    return !error
  }

  const handleNotifPrefChange = async (key: string, value: boolean) => {
    const prev = notifPrefs
    const next = { ...notifPrefs, [key]: value }
    setNotifPrefs(next)
    if (key === 'notification_sound') {
      localStorage.setItem('dr_notif_prefs_sound', String(value))
      return
    }
    const typeMap: Record<string, { type: string; channel: string }> = {
      referral_updates: { type: 'referral_update', channel: 'in_app' },
      new_messages: { type: 'message', channel: 'in_app' },
      profile_views: { type: 'profile_view', channel: 'in_app' },
      completion_reminders: { type: 'completion_reminder', channel: 'in_app' },
      product_announcements: { type: 'product_announcement', channel: 'email' },
      weekly_digest: { type: 'weekly_digest', channel: 'email' },
      email_opt_out: { type: 'all_email', channel: 'email' },
      referral_emails: { type: 'referral_update', channel: 'email' },
      reminder_emails: { type: 'referral_reminder', channel: 'email' },
    }
    const mapping = typeMap[key]
    if (!mapping) return
    if (await upsertNotifPref(mapping.type, mapping.channel, key === 'email_opt_out' ? !value : value)) {
      toast.success('Saved')
    } else {
      setNotifPrefs(prev)
      toast.error('Couldn’t save that setting. Try again.')
    }
  }

  const handlePrivacyChange = (key: string, value: boolean) => {
    const next = { ...privacy, [key]: value }
    setPrivacy(next)
    saveSettings({ privacy_settings: next })
  }

  useEffect(() => {
    const loadSecurity = async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession()
        const session = sessionData?.session
        if (session) {
          const ua = navigator.userAgent
          let device = 'Unknown device'
          if (ua.includes('Mac')) device = 'Mac'
          else if (ua.includes('Windows')) device = 'Windows PC'
          else if (ua.includes('iPhone')) device = 'iPhone'
          else if (ua.includes('Android')) device = 'Android device'
          else if (ua.includes('Linux')) device = 'Linux PC'

          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''
          const city = tz.split('/').pop()?.replace(/_/g, ' ') || ''

          setSessions([{
            id: session.access_token.slice(-8),
            device: `${device} · ${city}`,
            isCurrent: true,
          }])
        }
      } catch {
        setSessions([{ id: 'current', device: 'Current session', isCurrent: true }])
      }
    }
    loadSecurity()
  }, [])

  const handleUpdatePassword = async () => {
    if (!currentPassword || !newPassword || !confirmNew) {
      toast.error('Please fill in all password fields')
      return
    }
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters')
      return
    }
    if (newPassword !== confirmNew) {
      toast.error('New passwords do not match')
      return
    }
    setPasswordLoading(true)
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user?.email ?? '',
        password: currentPassword,
      })
      if (signInError) {
        toast.error('Current password is incorrect')
        return
      }
      if (await isPwnedPassword(newPassword)) {
        toast.error('This password has appeared in a data breach. Please choose a different one.')
        return
      }
      const reuse = await checkPasswordReuse(newPassword)
      if (reuse.isReused) {
        toast.error('You have used this password recently. Please choose a new one.')
        return
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) {
        toast.error(error.message)
      } else {
        void recordPasswordHistory(newPassword).then(({ error: histErr }) => {
          if (histErr) console.warn('Failed to record password history:', histErr)
        })
        toast.success('Password updated')
        setCurrentPassword('')
        setNewPassword('')
        setConfirmNew('')
      }
    } finally {
      setPasswordLoading(false)
    }
  }

  return (
    <>
    <div className="mx-auto max-w-4xl min-w-0 overflow-x-hidden space-y-6 pb-20 sm:pb-0">

      <PageHeader className="mb-0 md:mb-0" title="Settings" description="Manage your account, preferences and security" />

      {role === 'admin' && <MigrationReadiness />}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="h-auto w-full max-w-full justify-start overflow-x-auto scrollbar-none [contain:inline-size] sm:w-auto sm:flex-wrap sm:[contain:none]">
          <TabsTrigger value="workspace"><Building2 className="mr-1.5 h-4 w-4" /> Workspace</TabsTrigger>
          <TabsTrigger value="role"><Repeat2 className="mr-1.5 h-4 w-4" /> Switch role</TabsTrigger>
          <TabsTrigger value="notifications"><Bell className="mr-1.5 h-4 w-4" /> Notifications</TabsTrigger>
          <TabsTrigger value="privacy"><Lock className="mr-1.5 h-4 w-4" /> Privacy</TabsTrigger>
          <TabsTrigger value="security"><ShieldCheck className="mr-1.5 h-4 w-4" /> Security</TabsTrigger>
          <TabsTrigger value="appearance"><Palette className="mr-1.5 h-4 w-4" /> Appearance</TabsTrigger>
          <TabsTrigger value="billing" disabled title="Billing is not available yet"><CreditCard className="mr-1.5 h-4 w-4" aria-hidden="true" /> Billing <Lock className="ml-1 h-3 w-3" aria-hidden="true" /></TabsTrigger>
        </TabsList>

        <TabsContent value="workspace" className="mt-5 space-y-5">
          <WorkspaceVerificationCard />
        </TabsContent>

        <TabsContent value="role" className="mt-5">
          <RoleSwitchCard />
        </TabsContent>

        <TabsContent value="notifications" className="mt-5">
          <Card className="">
            <CardHeader><CardTitle className="text-base">Notification preferences</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border">
              <PushToggle userId={user?.id} />
              {([
                { key: 'referral_updates' as const, t: 'Referral status updates', d: 'Accepted, declined, review started — instantly', icon: Zap },
                { key: 'new_messages' as const, t: 'New messages', d: 'When someone messages you', icon: Mail },
                { key: 'profile_views' as const, t: 'Profile views', d: 'When a recruiter or professional views your profile', icon: User },
                { key: 'completion_reminders' as const, t: 'Profile completion reminders', d: 'Weekly nudge until you hit 90%', icon: Bell },
                { key: 'product_announcements' as const, t: 'Product announcements', d: 'New features and improvements', icon: Monitor },
                { key: 'weekly_digest' as const, t: 'Weekly digest email', d: 'A Sunday summary of your pipeline', icon: Mail },
                { key: 'referral_emails' as const, t: 'Referral status emails', d: 'An email when a professional accepts, declines or submits your request', icon: Mail },
                { key: 'reminder_emails' as const, t: 'Reminder emails', d: 'An email when a request to you has waited more than 3 days', icon: Mail },
              ]).map((n) => (
                <Row key={n.key} title={n.t} desc={n.d}>
                  <Switch checked={notifPrefs[n.key]} onCheckedChange={(v) => handleNotifPrefChange(n.key, v)} className="h-6 w-11 data-[state=checked]:bg-primary" />
                </Row>
              ))}
              <Row title="Email notifications off" desc="Disable all email notifications (in-app notifications still work)">
                <Switch checked={notifPrefs.email_opt_out} onCheckedChange={(v) => handleNotifPrefChange('email_opt_out', v)} className="h-6 w-11 data-[state=checked]:bg-primary" />
              </Row>
              <Row title="Notification sound" desc="Play a subtle sound when new in-app notifications arrive">
                <Switch checked={notifPrefs.notification_sound} onCheckedChange={(v) => handleNotifPrefChange('notification_sound', v)} className="h-6 w-11 data-[state=checked]:bg-primary" />
              </Row>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="privacy" className="mt-5">
          <Card className="">
            <CardHeader><CardTitle className="text-base">Privacy</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border">
              <p className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">Privacy controls are coming soon. These switches aren’t active yet.</p>
              <Row title="Public profile" desc="Appear in search results for professionals and recruiters"><Switch checked={privacy.public_profile} disabled onCheckedChange={(v) => handlePrivacyChange('public_profile', v)} className="h-6 w-11 data-[state=checked]:bg-primary" /></Row>
              <Row title="Show salary expectations" desc="Visible to verified recruiters only"><Switch checked={privacy.show_salary} disabled onCheckedChange={(v) => handlePrivacyChange('show_salary', v)} className="h-6 w-11 data-[state=checked]:bg-primary" /></Row>
              <Row title="Activity status" desc="Show when you're online in messages"><Switch checked={privacy.activity_status} disabled onCheckedChange={(v) => handlePrivacyChange('activity_status', v)} className="h-6 w-11 data-[state=checked]:bg-primary" /></Row>
              <Row title="Search engine indexing" desc="Allow your public profile to appear on Google"><Switch checked={privacy.search_indexing} disabled onCheckedChange={(v) => handlePrivacyChange('search_indexing', v)} className="h-6 w-11 data-[state=checked]:bg-primary" /></Row>
              {role === 'professional' && hideCompanyReady && (
                <Row title="Hide my company name" desc="Search and public views show only your industry and role; job seekers whose request you accepted still see it"><Switch checked={hideCompany} onCheckedChange={(v) => void handleHideCompanyChange(v)} className="h-6 w-11 data-[state=checked]:bg-primary" /></Row>
              )}
            </CardContent>
          </Card>
          <DataExportCard userId={user?.id} />
        </TabsContent>

        <TabsContent value="security" className="mt-5 space-y-5">
          <Card className="">
            <CardHeader><CardTitle className="text-base">Password</CardTitle></CardHeader>
            {!hasPasswordLogin ? (
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">You sign in with Google, so there is no password on this account yet. We can email you a link to set one.</p>
              <Button variant="outline" onClick={sendSetPasswordLink} disabled={setLinkSending}><KeyRound className="mr-1.5 h-4 w-4" /> {setLinkSending ? 'Sending...' : 'Email me a link'}</Button>
            </CardContent>
            ) : (
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5"><Label>Current password</Label><Input type="password" placeholder="••••••••" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>New password</Label><Input type="password" placeholder="••••••••" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Confirm new</Label><Input type="password" placeholder="••••••••" value={confirmNew} onChange={(e) => setConfirmNew(e.target.value)} /></div>
              <div><Button className="mt-1" onClick={handleUpdatePassword} disabled={passwordLoading}><KeyRound className="mr-1.5 h-4 w-4" /> {passwordLoading ? 'Updating...' : 'Update password'}</Button></div>
            </CardContent>
            )}
          </Card>
          <Card className="">
            <CardHeader><CardTitle className="text-base">Active sessions</CardTitle></CardHeader>
            <CardContent>
              {sessions.map((s) => (
                <div key={s.id} className="flex min-w-0 items-center justify-between rounded-lg border border-border px-3.5 py-2.5 text-sm">
                  <span className="flex min-w-0 items-center gap-2 truncate"><Laptop className="h-4 w-4 shrink-0 text-muted-foreground" /> <span className="truncate">{s.device}</span></span>
                  {s.isCurrent ? <Badge className="bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/10">This device</Badge> : <Button variant="ghost" size="sm" className="h-7 text-xs text-rose-500" onClick={() => {
                    toast.info('To revoke all other sessions, change your password below. All sessions will be invalidated.')
                    setActiveTab('security')
                  }}>Revoke</Button>}
                </div>
              ))}
            </CardContent>
          </Card>
          <Card className="border-rose-500/30">
            <CardHeader><CardTitle className="flex items-center gap-2 text-base text-rose-500"><Trash2 className="h-4 w-4" /> Danger zone</CardTitle></CardHeader>
            <CardContent className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <p className="min-w-0 text-sm text-muted-foreground">Permanently delete your account and all referral history. This cannot be undone.</p>
              <Button variant="outline" className="border-rose-500/40 text-rose-500 hover:bg-rose-500/10" disabled={deleting} onClick={() => {
                if (role === 'admin') { toast.error('Admin accounts cannot be self-deleted. Contact another admin.'); return }
                setDeleteDialogOpen(true)
              }}>{deleting ? 'Deleting...' : 'Delete account'}</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="appearance" className="mt-5 space-y-5">
          <Card className="">
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Globe className="h-4 w-4 text-primary" /> Language & region</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Language</Label>
                <Select value={language} onValueChange={(v) => { setLanguage(v); saveSettings({ language: v }) }}><SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English (US)</SelectItem>
                    <SelectItem value="en-gb">English (UK)</SelectItem>
                    <SelectItem value="es">Español</SelectItem>
                    <SelectItem value="hi">हिन्दी</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Timezone</Label>
                <Select value={timezone} onValueChange={(v) => { setTimezone(v); saveSettings({ timezone: v }) }}><SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pt">Pacific Time (UTC−7)</SelectItem>
                    <SelectItem value="et">Eastern Time (UTC−4)</SelectItem>
                    <SelectItem value="ist">India Standard (UTC+5:30)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="billing" className="mt-5">
          <Card className="">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted"><CreditCard className="h-6 w-6 text-muted-foreground" /></div>
              <h3 className="mt-4 text-lg font-semibold">Billing & Payments</h3>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">This feature is coming soon. Direct Refer is currently free for all users.</p>
              <Badge className="mt-4 border border-border bg-muted/50 text-muted-foreground"><Lock className="mr-1 h-3 w-3" /> Coming soon</Badge>
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>
    </div>
    <ConfirmDialog
      open={deleteDialogOpen}
      onOpenChange={setDeleteDialogOpen}
      title="Delete account"
      description="This will permanently delete your account and all data. This action cannot be undone."
      confirmLabel="Delete"
      onConfirm={async () => {
        setDeleting(true)
        try {
          const { data: sessionData } = await supabase.auth.getSession()
          const token = sessionData.session?.access_token
          if (!token) {
            toast.error('Your session expired. Sign in again to delete your account.')
            return
          }
          const res = await fetch('/api/delete-account', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
          if (!res.ok) {
            const body = await res.json().catch(() => ({}))
            toast.error(body?.error || 'Failed to delete account. Please contact support.')
            return
          }
          logout()
          await signOut().catch(() => undefined)
          toast.success('Account deleted successfully')
          navigate('/')
        } catch {
          toast.error('Failed to delete account. Please contact support.')
        } finally {
          setDeleting(false)
        }
      }}
    />
    </>
  )
}

function DataExportCard({ userId }: { userId?: string }) {
  const [busy, setBusy] = useState(false)
  const run = async () => {
    if (!userId) return
    setBusy(true)
    try {
      const { collectMyData, downloadJson } = await import('@/lib/exportMyData')
      const out = await collectMyData(userId)
      downloadJson(`directrefer-data-${out.exportedAt.slice(0, 10)}.json`, out)
      if (out.unavailable.length) toast.warning(`Downloaded. Some parts couldn’t be read: ${out.unavailable.join(', ')}`)
      else toast.success('Your data is downloading')
    } catch {
      toast.error('Couldn’t prepare your data. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="mt-5">
      <CardHeader><CardTitle className="text-base">Your data</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Download your profile, referrals, applications, messages and settings as a JSON file.</p>
        <Button variant="outline" onClick={run} disabled={!userId || busy} className="shrink-0 gap-2">
          <Download className="h-4 w-4" /> {busy ? 'Preparing…' : 'Download my data'}
        </Button>
      </CardContent>
    </Card>
  )
}

function WorkspaceVerificationCard() {
  const [verifyOpen, setVerifyOpen] = useState(false)
  const { status, fetchStatus } = useVerification()
  const { professionalVerified, recruiterVerified } = useAuth()

  useEffect(() => { fetchStatus() }, [])

  return (
    <>
      <Card className="">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4 text-primary" /> Work Identity Verification
          </CardTitle>
          <CardDescription>Optional — verify your corporate credentials to earn a verified badge</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className={cn(
              'min-w-0 rounded-xl border p-4 transition-colors',
              professionalVerified ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-muted',
            )}>
              <div className="flex min-w-0 items-center justify-between">
                <span className="truncate text-sm font-medium">Professional</span>
                {professionalVerified ? (
                  <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Check className="mr-1 h-3 w-3" /> Verified
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    Unverified
                  </Badge>
                )}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {professionalVerified
                  ? 'You can give referrals, reviews, and mentorship.'
                  : 'Verify to earn a verified badge on your profile.'}
              </p>
            </div>
            <div className={cn(
              'min-w-0 rounded-xl border p-4 transition-colors',
              recruiterVerified ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-muted',
            )}>
              <div className="flex min-w-0 items-center justify-between">
                <span className="truncate text-sm font-medium">Recruiter</span>
                {recruiterVerified ? (
                  <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Check className="mr-1 h-3 w-3" /> Verified
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    Unverified
                  </Badge>
                )}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {recruiterVerified
                  ? 'You can post jobs and contact candidates.'
                  : 'Verify to earn a verified badge on your profile.'}
              </p>
            </div>
          </div>

          {!professionalVerified && !recruiterVerified && (
            <Button onClick={() => setVerifyOpen(true)} className="gap-2">
              <ShieldCheck className="h-4 w-4" /> Verify Work Identity
            </Button>
          )}
          {status.hasPendingRequest && (
            <p className="text-xs text-muted-foreground">A verification request is pending review.</p>
          )}
        </CardContent>
      </Card>
      <VerificationModal open={verifyOpen} onOpenChange={setVerifyOpen} />
    </>
  )
}

interface RoleChangeRow {
  id: string
  from_role: string
  to_role: string
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  reviewed_at: string | null
}

const ROLE_LABELS: Record<string, string> = {
  job_seeker: 'Job Seeker',
  professional: 'Professional',
  recruiter: 'Recruiter',
  admin: 'Admin',
}

function RoleSwitchCard() {
  const { role } = useApp()
  const { user } = useAuth()
  const current = toDbRole(role)
  const [rows, setRows] = useState<RoleChangeRow[]>([])
  const [target, setTarget] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    if (!user) return
    const { data, error } = await supabase
      .from('role_change_requests')
      .select('id, from_role, to_role, status, created_at, reviewed_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5)
    if (!error) setRows((data ?? []) as RoleChangeRow[])
  }, [user])

  useEffect(() => { load() }, [load])

  const pending = rows.find(r => r.status === 'pending')
  const lastReviewed = rows.find(r => r.status !== 'pending')
  const targets = ['job_seeker', 'professional', 'recruiter'].filter(r => r !== current)

  const submit = async () => {
    if (!target) return
    setSubmitting(true)
    const { error } = await supabase.rpc('request_role_change', { p_to_role: target })
    setSubmitting(false)
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success('Role change request submitted — an admin will review it')
    setTarget('')
    load()
  }

  return (
    <Card className="">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Repeat2 className="h-4 w-4 text-primary" /> Switch role
        </CardTitle>
        <CardDescription>One account, one active role — switching is requested here and approved by an admin</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between rounded-xl border p-4">
          <div className="min-w-0">
            <p className="text-sm font-medium">Current role</p>
            <p className="truncate text-xs text-muted-foreground">Your dashboard and permissions follow this role.</p>
          </div>
          <Badge variant="outline" className="shrink-0 border-primary/30 text-primary">
            {ROLE_LABELS[current] ?? current}
          </Badge>
        </div>

        {current === 'admin' ? (
          <p className="text-xs text-muted-foreground">
            Admins manage roles from the admin panel — no self-service request needed.
          </p>
        ) : pending ? (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
              <Badge variant="outline" className="border-amber-500/40 text-amber-600 dark:text-amber-400">Pending</Badge>
              <span>{ROLE_LABELS[pending.from_role] ?? pending.from_role}</span>
              <span aria-hidden="true">→</span>
              <span>{ROLE_LABELS[pending.to_role] ?? pending.to_role}</span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Requested {new Date(pending.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} — waiting for admin review. Your current role stays active until it is approved.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <Label htmlFor="role-switch-target">Request a new role</Label>
            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger id="role-switch-target">
                <SelectValue placeholder="Choose a role" />
              </SelectTrigger>
              <SelectContent>
                {targets.map(r => (
                  <SelectItem key={r} value={r}>{ROLE_LABELS[r] ?? r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={submit} disabled={!target || submitting}>
              {submitting && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Request switch
            </Button>
            <p className="text-xs text-muted-foreground">
              Reviewed by an admin: your role changes only on approval, your old profile is archived (never deleted), and open referrals or applications must close first. Recruiter access always needs admin approval; Job Seeker → Professional additionally requires existing work-identity verification.
            </p>
          </div>
        )}

        {!pending && lastReviewed && (
          <p className="text-xs text-muted-foreground">
            Last request: {ROLE_LABELS[lastReviewed.from_role] ?? lastReviewed.from_role} → {ROLE_LABELS[lastReviewed.to_role] ?? lastReviewed.to_role} — {lastReviewed.status} on {new Date(lastReviewed.reviewed_at ?? lastReviewed.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
