import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import {
  Bell, Building2, ChevronRight, KeyRound, Laptop, Lock, Mail,
  Repeat2, ShieldCheck, Trash2, Zap, Loader2, Download,
} from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { MigrationReadiness } from '@/components/MigrationReadiness'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { localNotifPref, setLocalNotifPref } from '@/lib/notifPrefs'
import { supabase } from '@/lib/supabase'
import { isPwnedPassword } from '@/lib/hibp'
import { checkPasswordReuse, recordPasswordHistory } from '@/lib/passwordHistory'
import { hideCompanySupported } from '@/lib/db'
import { PushToggle } from '@/components/settings/PushToggle'
import { VerificationCard } from '@/components/settings/VerificationCard'
import { Button } from '@/components/ds'
import { toDbRole } from '@/data/constants'

interface Session {
  id: string
  device: string
  isCurrent: boolean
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
  const [signingOutOthers, setSigningOutOthers] = useState(false)
  const signOutOtherDevices = async () => {
    setSigningOutOthers(true)
    const { error } = await supabase.auth.signOut({ scope: 'others' })
    setSigningOutOthers(false)
    if (error) toast.error('Couldn’t sign out other devices. Try again.')
    else toast.success('Signed out on all other devices')
  }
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
    referral_updates: true, new_messages: true, email_opt_out: false,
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
        }
        if (row.channel === 'email') {
          if (row.type === 'all_email') map.email_opt_out = !row.enabled
          if (row.type === 'referral_update') map.referral_emails = row.enabled
          if (row.type === 'referral_reminder') map.reminder_emails = row.enabled
        }
      }
      if (map.referral_updates !== undefined) setLocalNotifPref('referral_updates', map.referral_updates)
      if (map.new_messages !== undefined) setLocalNotifPref('new_messages', map.new_messages)
      setNotifPrefs((prev) => ({ ...prev, ...map, notification_sound: localNotifPref('notification_sound') }))
    }
    loadPrefs()
  }, [user])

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
    if (key === 'notification_sound' || key === 'referral_updates' || key === 'new_messages') setLocalNotifPref(key, value)
    if (key === 'notification_sound') return
    const typeMap: Record<string, { type: string; channel: string }> = {
      referral_updates: { type: 'referral_update', channel: 'in_app' },
      new_messages: { type: 'message', channel: 'in_app' },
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
    <div className="mx-auto w-full max-w-[1040px] min-w-0 space-y-6 pb-20 [--card-radius:24px] sm:pb-0">

      <header>
        <h1 className="text-[22px] font-semibold leading-tight tracking-tight sm:text-[25px]">Settings</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Manage your account, preferences and security</p>
      </header>

      {role === 'admin' && <MigrationReadiness />}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="grid min-w-0 items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <TabsList aria-label="Settings sections" className="-mx-4 flex h-auto w-auto max-w-none justify-start gap-1.5 overflow-x-auto rounded-none bg-transparent px-4 py-0 scrollbar-none sm:mx-0 sm:px-0 lg:sticky lg:top-24 lg:w-full lg:flex-col lg:items-stretch lg:gap-0.5 lg:overflow-visible">
          <TabsTrigger value="workspace" className={TAB_TRIGGER}><Building2 className="h-4 w-4" /> Workspace</TabsTrigger>
          <TabsTrigger value="role" className={TAB_TRIGGER}><Repeat2 className="h-4 w-4" /> Switch role</TabsTrigger>
          <TabsTrigger value="notifications" className={TAB_TRIGGER}><Bell className="h-4 w-4" /> Notifications</TabsTrigger>
          <TabsTrigger value="privacy" className={TAB_TRIGGER}><Lock className="h-4 w-4" /> Privacy</TabsTrigger>
          <TabsTrigger value="security" className={TAB_TRIGGER}><ShieldCheck className="h-4 w-4" /> Security</TabsTrigger>
        </TabsList>

        <TabsContent value="workspace" className="mt-0 min-w-0 space-y-5">
          <WorkspaceVerificationCard />
        </TabsContent>

        <TabsContent value="role" className="mt-0 min-w-0">
          <RoleSwitchCard />
        </TabsContent>

        <TabsContent value="notifications" className="mt-0 min-w-0">
          <Card className="">
            <CardHeader><CardTitle className="text-base">Notification preferences</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border">
              <PushToggle userId={user?.id} />
              {([
                { key: 'referral_updates' as const, t: 'Referral status updates', d: 'Accepted, declined or review started, as it happens', icon: Zap },
                { key: 'new_messages' as const, t: 'New messages', d: 'When someone messages you', icon: Mail },
                { key: 'referral_emails' as const, t: 'Referral status emails', d: 'An email when a professional accepts, declines or submits your request', icon: Mail },
                { key: 'reminder_emails' as const, t: 'Reminder emails', d: 'An email when a request to you has waited more than 3 days', icon: Mail },
              ]).map((n) => (
                <Row key={n.key} title={n.t} desc={n.d}>
                  <Switch checked={notifPrefs[n.key]} onCheckedChange={(v) => handleNotifPrefChange(n.key, v)} aria-label={n.t} />
                </Row>
              ))}
              <Row title="Email notifications" desc="Turn off to stop all emails. In-app notifications still work.">
                <Switch checked={!notifPrefs.email_opt_out} onCheckedChange={(v) => handleNotifPrefChange('email_opt_out', !v)} aria-label="Email notifications" />
              </Row>
              <Row title="Notification sound" desc="Play a subtle sound when new in-app notifications arrive">
                <Switch checked={notifPrefs.notification_sound} onCheckedChange={(v) => handleNotifPrefChange('notification_sound', v)} aria-label="Notification sound" />
              </Row>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="privacy" className="mt-0 min-w-0 space-y-5">
          {role === 'professional' && hideCompanyReady && (
          <Card className="">
            <CardHeader><CardTitle className="text-base">Privacy</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border">
                <Row title="Hide my company name" desc="Search and public views show only your industry and role; job seekers whose request you accepted still see it"><Switch checked={hideCompany} onCheckedChange={(v) => void handleHideCompanyChange(v)} aria-label="Hide my company name" /></Row>
            </CardContent>
          </Card>
          )}
          <DataExportCard userId={user?.id} />
        </TabsContent>

        <TabsContent value="security" className="mt-0 min-w-0 space-y-5">
          <Card className="">
            <CardHeader><CardTitle className="text-base">Password</CardTitle></CardHeader>
            {!hasPasswordLogin ? (
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">You sign in with Google, so there is no password on this account yet. We can email you a link to set one.</p>
              <Button variant="secondary" onClick={sendSetPasswordLink} disabled={setLinkSending}><KeyRound className="mr-1.5 h-4 w-4" /> {setLinkSending ? 'Sending…' : 'Email me a link'}</Button>
            </CardContent>
            ) : (
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5"><Label>Current password</Label><Input type="password" placeholder="••••••••" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>New password</Label><Input type="password" placeholder="••••••••" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div>
              <div className="space-y-1.5"><Label>Confirm new</Label><Input type="password" placeholder="••••••••" value={confirmNew} onChange={(e) => setConfirmNew(e.target.value)} /></div>
              <div><Button className="mt-1" onClick={handleUpdatePassword} disabled={passwordLoading}><KeyRound className="mr-1.5 h-4 w-4" /> {passwordLoading ? 'Updating…' : 'Update password'}</Button></div>
            </CardContent>
            )}
          </Card>
          <Card className="">
            <CardHeader><CardTitle className="text-base">Active sessions</CardTitle></CardHeader>
            <CardContent>
              {sessions.map((s) => (
                <div key={s.id} className="flex min-w-0 items-center justify-between rounded-lg border border-border px-3.5 py-2.5 text-sm">
                  <span className="flex min-w-0 items-center gap-2 truncate"><Laptop className="h-4 w-4 shrink-0 text-muted-foreground" /> <span className="truncate">{s.device}</span></span>
                  {s.isCurrent && <Badge variant="outline" className="border-success/30 text-success">This device</Badge>}
                </div>
              ))}
              <Button variant="secondary" size="sm" className="mt-3" disabled={signingOutOthers} onClick={signOutOtherDevices}>{signingOutOthers ? 'Signing out...' : 'Sign out other devices'}</Button>
            </CardContent>
          </Card>
          <Card className="border-destructive/30">
            <CardHeader><CardTitle className="flex items-center gap-2 text-base text-destructive"><Trash2 className="h-4 w-4" /> Delete account</CardTitle></CardHeader>
            <CardContent className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <p className="min-w-0 text-sm text-muted-foreground">Permanently delete your account and all referral history. This cannot be undone.</p>
              <Button variant="danger" disabled={deleting} onClick={() => {
                if (role === 'admin') { toast.error('Admin accounts cannot be self-deleted. Contact another admin.'); return }
                setDeleteDialogOpen(true)
              }}>{deleting ? 'Deleting…' : 'Delete account'}</Button>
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
        <Button variant="secondary" onClick={run} disabled={!userId || busy} className="shrink-0 gap-2">
          <Download className="h-4 w-4" /> {busy ? 'Preparing…' : 'Download my data'}
        </Button>
      </CardContent>
    </Card>
  )
}

function WorkspaceVerificationCard() {
  const { role } = useApp()
  const { user, refreshWorkspaceStatus } = useAuth()
  if (!user) return null
  const providers = (user.identities ?? []).map((identity) => identity.provider)
  const signInMethod = providers.includes('google') ? 'Google' : providers.includes('linkedin_oidc') ? 'LinkedIn' : 'email'
  return <VerificationCard userId={user.id} role={role} signInMethod={signInMethod} onChanged={() => void refreshWorkspaceStatus()} />
}

interface RoleChangeRow {
  id: string
  from_role: string
  to_role: string
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  reviewed_at: string | null
}

const TAB_TRIGGER = "h-9 flex-none justify-start gap-2 rounded-full border border-[hsl(var(--surface-border))] px-3.5 text-[13px] font-medium text-muted-foreground shadow-none transition-colors hover:text-foreground data-[state=active]:border-primary/40 data-[state=active]:bg-primary/10 data-[state=active]:text-foreground data-[state=active]:shadow-none dark:data-[state=active]:border-primary/40 dark:data-[state=active]:bg-primary/10 lg:h-10 lg:w-full lg:border-transparent lg:px-3 lg:text-sm lg:data-[state=active]:border-transparent dark:lg:data-[state=active]:border-transparent"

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
    toast.success('Role change request sent. An admin will review it.')
    setTarget('')
    load()
  }

  return (
    <Card className="">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Repeat2 className="h-4 w-4 text-primary" /> Switch role
        </CardTitle>
        <CardDescription>One account has one active role. Ask to switch here and an admin approves it.</CardDescription>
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
            Admins manage roles from the admin panel, so there is nothing to request here.
          </p>
        ) : pending ? (
          <div className="rounded-2xl border border-warning/40 p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
              <Badge variant="outline" className="border-warning/40 text-warning">Pending</Badge>
              <span>{ROLE_LABELS[pending.from_role] ?? pending.from_role}</span>
              <span aria-hidden="true">→</span>
              <span>{ROLE_LABELS[pending.to_role] ?? pending.to_role}</span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Requested {new Date(pending.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}. Waiting for admin review. Your current role stays active until it is approved.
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
