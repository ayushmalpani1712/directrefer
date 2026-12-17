import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef, type ReactNode } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { isPwnedPassword } from '@/lib/hibp'
import { checkSessionInvalidation } from '@/lib/sessionInvalidation'
import { logAndCheckActivity } from '@/lib/suspiciousActivity'
import { rememberPushFor, takePushResume } from '@/lib/pushResume'
import type { User, Session } from '@supabase/supabase-js'

interface AuthState {
  user: User | null
  session: Session | null
  loading: boolean
  emailVerified: boolean
  needsVerification: boolean
  professionalVerified: boolean
  recruiterVerified: boolean
  activeWorkspace: string
  signUp: (email: string, password: string, meta?: { full_name?: string; role?: string }) => Promise<{ error?: string; needsVerification?: boolean }>
  signIn: (email: string, password: string) => Promise<{ error?: string; needsVerification?: boolean }>
  signInWithGoogle: () => Promise<{ error?: string }>
  signInWithGoogleIdToken: (idToken: string, nonce?: string) => Promise<{ error?: string }>
  signInWithLinkedIn: () => Promise<{ error?: string }>
  signOut: (opts?: { scope?: 'local' | 'global' | 'others'; resumePush?: boolean }) => Promise<void>
  refreshWorkspaceStatus: () => Promise<void>
}

const AuthCtx = createContext<AuthState | null>(null)

function cleanError(msg: string): string {
  return msg.replace(/\s*\{\}\s*$/, '').replace(/Invalid login credentials/gi, 'Invalid email or password').trim()
}

const SIGNUP_ROLE_KEY = 'dr_signup_role'
const CONFIRM_PENDING_KEY = 'dr_confirm_pending'

function readSignupRole(): string | null {
  try {
    return localStorage.getItem(SIGNUP_ROLE_KEY)
  } catch {
    return null
  }
}

async function ensureUserRow(user: User) {
  const meta = user.user_metadata
  const storedRole = readSignupRole()
  const role = (meta?.role as string) || storedRole || 'job_seeker'
  const fullName = meta?.full_name || meta?.name || user.email?.split('@')[0] || 'User'
  const provider = user.app_metadata?.provider || 'email'
  const photo =
    typeof meta?.avatar_url === 'string' && meta.avatar_url
      ? meta.avatar_url
      : typeof meta?.picture === 'string' && meta.picture
        ? meta.picture
        : ''

  const common = {
    email: user.email || '',
    full_name: fullName,
    email_verified: provider !== 'email',
    verified: provider !== 'email',
    last_login_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('users')
    .update(common)
    .eq('id', user.id)
    .select('id, avatar_url')
  if (error) throw error

  if (!data?.length) {
    await supabase.from('users').insert({
      id: user.id,
      ...common,
      role,
      ...(photo ? { avatar_url: photo } : {}),
    })
    try {
      localStorage.setItem(CONFIRM_PENDING_KEY, '1')
    } catch {
      /* ignore */
    }
  } else if (photo && !data[0].avatar_url) {
    await supabase
      .from('users')
      .update({ avatar_url: photo })
      .eq('id', user.id)
      .is('avatar_url', null)
  }
  if (storedRole) {
    try {
      localStorage.removeItem(SIGNUP_ROLE_KEY)
    } catch {
      /* ignore */
    }
  }
  // Single-role enforcement: users.role is NEVER rewritten on login — role
  // only changes through approve_role_change() or an admin (R1/R6).
}

export const SIGNUP_ROLE_STORAGE_KEY = SIGNUP_ROLE_KEY
export const CONFIRM_CARD_PENDING_KEY = CONFIRM_PENDING_KEY

export function stashSignupRole(role: string | null | undefined) {
  if (!role || role === 'admin') return
  const mapped = role === 'student' ? 'job_seeker' : role
  try {
    localStorage.setItem(SIGNUP_ROLE_KEY, mapped)
  } catch {
    /* ignore */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [emailVerified, setEmailVerified] = useState(true)
  const [needsVerification, setNeedsVerification] = useState(false)
  const [professionalVerified, setProfessionalVerified] = useState(false)
  const [recruiterVerified, setRecruiterVerified] = useState(false)
  const [activeWorkspace, setActiveWorkspace] = useState('job_seeker')
  const initializedRef = useRef(false)

  const syncAuthState = async (u: User) => {
    setEmailVerified(true)
    try {
      const { data: wsData } = await supabase
        .from('users')
        .select('professional_verified, recruiter_verified, active_workspace')
        .eq('id', u.id)
        .maybeSingle()
      if (wsData) {
        setProfessionalVerified(wsData.professional_verified ?? false)
        setRecruiterVerified(wsData.recruiter_verified ?? false)
        setActiveWorkspace(wsData.active_workspace ?? 'job_seeker')
      }
    } catch (err) {
      console.error('Failed to sync auth state:', err)
    }
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session: s } }) => {
      setSession(s)
      setUser(s?.user ?? null)
      if (s?.user) {
        // M8 session invalidation: must run BEFORE ensureUserRow, which rewrites
        // users.last_login_at on every load and would mask an active admin kick.
        const inv = await checkSessionInvalidation()
        if (inv.error) console.warn('Session invalidation check failed:', inv.error)
        if (inv.isInvalidated) {
          toast.error('Your session was ended by an administrator. Please sign in again.')
          await supabase.auth.signOut()
          setLoading(false)
          initializedRef.current = true
          return
        }
        // Run ensureUserRow + workspace fetch in parallel instead of sequential
        await Promise.all([
          ensureUserRow(s.user).catch((err) => { console.error('Failed to ensure user row:', err); toast.error('Failed to initialize profile') }),
          syncAuthState(s.user),
        ])
      }
      setLoading(false)
      initializedRef.current = true
    }).catch((err) => {
      console.error('getSession failed:', err)
      toast.error('Failed to load session')
      setLoading(false)
      initializedRef.current = true
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, s) => {
      // Skip INITIAL_SESSION — already handled by getSession() above
      if (!initializedRef.current && event === 'INITIAL_SESSION') return

      setSession(s)
      // Only update user reference on sign-in/sign-out — not on TOKEN_REFRESHED
      // (avoids triggering loadRealData re-runs that overwrite toggle state)
      if (event !== 'TOKEN_REFRESHED') {
        setUser(s?.user ?? null)
      }

      // Only run full auth state sync on sign-in/sign-out events, not on token refresh
      if (s?.user && event !== 'TOKEN_REFRESHED') {
        await syncAuthState(s.user)
      } else if (!s?.user) {
        setEmailVerified(true)
        setProfessionalVerified(false)
        setRecruiterVerified(false)
        setActiveWorkspace('job_seeker')
      }

      // Only transition loading→false on state-changing events.
      // TOKEN_REFRESHED must NOT call setLoading(false) because it can fire
      // before getSession() resolves, causing user=null + loading=false → redirect to /login.
      if (event !== 'TOKEN_REFRESHED' && event !== 'INITIAL_SESSION') {
        setLoading(false)
      }

      if (event === 'SIGNED_IN') {
        const h = window.location.hash
        const hasOAuthTokens = h.includes('access_token') || h.includes('code=')
        const hasCodeInSearch = window.location.search.includes('code=')
        if (hasOAuthTokens || hasCodeInSearch) {
          window.history.replaceState({}, '', window.location.pathname + window.location.hash.split('?')[0])
        }
        // Refresh last_login_at on every real sign-in (password signIn already
        // does this; OAuth did not). Without it, an OAuth user re-logging in
        // after an admin kick would stay "invalidated" on every app load until
        // the invalidation expires.
        if (s?.user) ensureUserRow(s.user).catch(() => {})
        void logAndCheckActivity('bulk_login', { event: 'SIGNED_IN' })
          .then(({ blocked }) => {
            if (blocked) toast.warning('Unusual sign-in volume detected. Please wait a few minutes before trying again.')
          })
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const signUp = useCallback(async (email: string, password: string, meta?: { full_name?: string; role?: string }) => {
    if (password.length < 8) return { error: 'Password must be at least 8 characters' }
    if (await isPwnedPassword(password)) return { error: 'This password has appeared in a data breach. Please choose a different one.' }

    const allowedRoles = ['job_seeker', 'professional', 'recruiter']
    const roleMap: Record<string, string> = {
      student: 'job_seeker',
      professional: 'professional',
      recruiter: 'recruiter',
    }
    const requestedRole = roleMap[meta?.role || ''] || 'job_seeker'
    const safeRole = allowedRoles.includes(requestedRole) ? requestedRole : 'job_seeker'
    const dbMeta = meta ? { ...meta, role: safeRole } : { role: 'job_seeker' }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: dbMeta },
    })
    if (error) {
      const msg = cleanError(error.message)
      if (msg.includes('already registered')) return { error: 'An account with this email already exists. Please sign in.' }
      if (msg.includes('valid email')) return { error: 'Please enter a valid email address.' }
      return { error: msg }
    }

    // Ensure user row exists (fire-and-forget — don't block login)
    if (data.user) {
      ensureUserRow(data.user).catch(() => {})
    }

    // If Supabase email confirmation is enabled, data.session will be null
    const needsVerification = !data.session
    if (needsVerification) setNeedsVerification(true)

    return { needsVerification }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return { error: cleanError(error.message) }

    setNeedsVerification(false)
    setEmailVerified(true)
    if (data.user) {
      ensureUserRow(data.user).catch(() => {})
    }
    return {}
  }, [])

  const signInWithGoogle = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    })
    if (error) return { error: cleanError(error.message) }
    return {}
  }, [])

  const signInWithGoogleIdToken = useCallback(async (idToken: string, nonce?: string) => {
    try {
      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
        nonce,
      })
      if (error) return { error: cleanError(error.message) }
      return {}
    } catch (err) {
      console.error('signInWithIdToken exception:', err)
      return { error: 'Google sign-in failed. Please try again.' }
    }
  }, [])

  const signInWithLinkedIn = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'linkedin_oidc',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })
    if (error) return { error: cleanError(error.message) }
    return {}
  }, [])

  const signOut = useCallback(async (opts?: { scope?: 'local' | 'global' | 'others'; resumePush?: boolean }) => {
    if (opts?.scope !== 'others') {
      const userId = (await supabase.auth.getSession().catch(() => null))?.data.session?.user.id
      await Promise.race([
        import('@/lib/push').then(async (m) => {
          if (opts?.resumePush && userId && await m.currentPushSubscription()) rememberPushFor(userId)
          return m.disablePush()
        }).catch(() => false),
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ])
    }
    if (opts?.scope !== 'others') {
      await import('@/lib/fileUrl').then((m) => m.clearFileUrlCache()).catch(() => undefined)
    }
    try {
      await supabase.auth.signOut(opts?.scope ? { scope: opts.scope } : undefined)
    } catch (err) {
      console.error('Sign out error:', err)
    }
    setUser(null)
    setSession(null)
    setEmailVerified(true)
    setNeedsVerification(false)
    setProfessionalVerified(false)
    setRecruiterVerified(false)
    setActiveWorkspace('job_seeker')
    // Clear persisted workspace to prevent stale role leaking to next account
    try {
      document.cookie = 'dr_active_workspace=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT'
      localStorage.removeItem('dr_active_role')
    } catch { /* ignore */ }
  }, [])

  const refreshWorkspaceStatus = useCallback(async () => {
    if (!user) return
    try {
      const { data } = await supabase
        .from('users')
        .select('professional_verified, recruiter_verified, active_workspace')
        .eq('id', user.id)
        .single()
      if (data) {
        setProfessionalVerified(data.professional_verified ?? false)
        setRecruiterVerified(data.recruiter_verified ?? false)
        setActiveWorkspace(data.active_workspace ?? 'job_seeker')
      }
    } catch (err) {
      console.error('Failed to fetch workspace status:', err)
    }
  }, [user])

  useEffect(() => {
    const id = user?.id
    if (!id || !('Notification' in window)) return
    if (!takePushResume(id, Notification.permission)) return
    import('@/lib/push').then((m) => m.enablePush(id)).catch(() => undefined)
  }, [user?.id])

  const value = useMemo<AuthState>(() => ({
    user, session, loading, emailVerified, needsVerification, professionalVerified, recruiterVerified, activeWorkspace, signUp, signIn, signInWithGoogle, signInWithGoogleIdToken, signInWithLinkedIn, signOut, refreshWorkspaceStatus,
  }), [user, session, loading, emailVerified, needsVerification, professionalVerified, recruiterVerified, activeWorkspace, signUp, signIn, signInWithGoogle, signInWithGoogleIdToken, signInWithLinkedIn, signOut, refreshWorkspaceStatus])

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthCtx)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
