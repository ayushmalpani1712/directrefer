import { useRef, useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Send,
  Shield,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/context/AuthContext'
import { useApp } from '@/context/AppContext'
import GoogleSignInButton from '@/components/GoogleSignInButton'
import { ROLE_META, ROLE_ROUTE, RECRUITER_VISIBLE, type Role } from '@/data/constants'
import { cn, clearWorkspaceCookie } from '@/lib/utils'
import { toast } from 'sonner'
import { captureUTMFromURL, storeUTMParams, persistUTMEvent } from '@/lib/analytics'
import { validateInviteCode, recordInviteUse } from '@/lib/invites'

const BRUTE_FORCE_KEY = 'dr_login_attempts'
const MAX_ATTEMPTS = 5
const LOCKOUT_MS = 15 * 60 * 1000

interface LoginAttempts {
  count: number
  lockedUntil: number
}

function getLoginAttempts(email: string): LoginAttempts {
  try {
    const raw = localStorage.getItem(`${BRUTE_FORCE_KEY}:${email.toLowerCase()}`)
    if (!raw) return { count: 0, lockedUntil: 0 }
    return JSON.parse(raw)
  } catch {
    return { count: 0, lockedUntil: 0 }
  }
}

function setLoginAttempts(email: string, attempts: LoginAttempts) {
  try {
    localStorage.setItem(`${BRUTE_FORCE_KEY}:${email.toLowerCase()}`, JSON.stringify(attempts))
  } catch { /* ignore */ }
}

function clearLoginAttempts(email: string) {
  try {
    localStorage.removeItem(`${BRUTE_FORCE_KEY}:${email.toLowerCase()}`)
  } catch { /* ignore */ }
}

function getLockoutTimeRemaining(lockedUntil: number): number {
  const remaining = lockedUntil - Date.now()
  return remaining > 0 ? remaining : 0
}

function formatTimeRemaining(ms: number): string {
  const totalSec = Math.ceil(ms / 1000)
  const min = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  if (min > 0) return `${min}m ${sec}s`
  return `${sec}s`
}

const ROLE_CARDS: { role: Role; icon: typeof GraduationCap; label: string; description: string }[] = [
  { role: 'student', icon: GraduationCap, label: 'Job Seeker', description: 'Find jobs and get referred' },
  { role: 'professional', icon: Briefcase, label: 'Professional', description: 'Refer candidates to opportunities' },
  ...(RECRUITER_VISIBLE ? [{ role: 'recruiter' as Role, icon: Users, label: 'Recruiter', description: 'Hire top talent' }] : []),
]

const PIPELINE_STEPS = [
  { icon: Send, label: 'Request sent' },
  { icon: Clock, label: 'Under review' },
  { icon: CheckCircle2, label: 'Accepted' },
]

const PANEL_POINTS = [
  { title: 'Free for job seekers', desc: 'No fees. You ask a person, and open roles are there when recruiters post them.' },
  { title: 'Work email checked', desc: 'Professionals verify their employer with a code sent to their work email before earning a verified badge.' },
  { title: 'Request limits', desc: 'Request limits protect every professional. Contact details are hidden until a request is accepted.' },
]

const LABEL_CLASS = 'text-[13px] font-medium text-foreground'

const FIELD_CLASS = 'h-11 rounded-[22px] border border-input bg-card text-foreground shadow-none placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15'

const GOOGLE_WRAP_CLASS = '[&>button]:rounded-[22px] [&>button]:border-[hsl(var(--surface-border))] [&>button]:bg-card [&>button]:text-foreground [&>button]:transition-colors [&>button]:duration-150 [&>button:hover]:border-foreground/25 [&>button:hover]:bg-card'

export default function Login() {
  const { signIn, signUp, signInWithLinkedIn } = useAuth()
  const { role, roleLoaded, roleUnknown, authed, setViewingAs } = useApp()
  const navigate = useNavigate()
  const [selected, setSelected] = useState<Role | null>('student')
  const [pickerTouched, setPickerTouched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [fullName, setFullName] = useState('')
  const [isAdult, setIsAdult] = useState(false)
  const [inviteCode, setInviteCode] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [readyToNavigate, setReadyToNavigate] = useState(false)
  const [submitCount, setSubmitCount] = useState(0)
  const preventNavRef = useRef(false)
  const [lockoutRemaining, setLockoutRemaining] = useState(0)

  useEffect(() => {
    if (!email) { setLockoutRemaining(0); return }
    const attempts = getLoginAttempts(email)
    if (attempts.lockedUntil > Date.now()) {
      setLockoutRemaining(getLockoutTimeRemaining(attempts.lockedUntil))
      const interval = setInterval(() => {
        const remaining = getLockoutTimeRemaining(attempts.lockedUntil)
        setLockoutRemaining(remaining)
        if (remaining <= 0) clearInterval(interval)
      }, 1000)
      return () => clearInterval(interval)
    } else {
      setLockoutRemaining(0)
    }
  }, [email])

  useEffect(() => {
    const utm = captureUTMFromURL()
    storeUTMParams(utm)
    persistUTMEvent()
    const params = new URLSearchParams(window.location.search)
    const code = params.get('invite')
    if (code) {
      validateInviteCode(code).then((result) => {
        if (result.valid) setInviteCode(code)
      })
    }
  }, [])

  useEffect(() => {
    if (!(authed && roleLoaded)) return
    if (roleUnknown) return
    if (!readyToNavigate && loading) return
    if (role === 'admin') {
      const target = pickerTouched && selected ? selected : 'admin'
      setViewingAs(target)
      navigate(ROLE_ROUTE[target], { replace: true })
      return
    }
    if (pickerTouched && selected && selected !== role) {
      setError(`This is a ${ROLE_META[role].label} account — it can't open the ${ROLE_META[selected].label} workspace. Pick ${ROLE_META[role].label} below to continue, or create a ${ROLE_META[selected].label} account.`)
      return
    }
    navigate(ROLE_ROUTE[role], { replace: true })
  }, [readyToNavigate, submitCount, loading, authed, roleLoaded, roleUnknown, role, selected, pickerTouched, navigate, setViewingAs])

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setError(null)
    if (!selected) {
      setError('Please select a role (Job Seeker or Professional).')
      setLoading(false)
      return
    }
    if (!email || !password) {
      setError('Please enter email and password.')
      return
    }
    setLoading(true)
    try {
      if (!isSignUp) {
        const attempts = getLoginAttempts(email)
        if (attempts.lockedUntil > Date.now()) {
          const remaining = formatTimeRemaining(getLockoutTimeRemaining(attempts.lockedUntil))
          setError(`Account temporarily locked due to too many failed attempts. Try again in ${remaining}.`)
          setLoading(false)
          return
        }
      }
      if (isSignUp) {
        if (!isAdult) {
          setError('Please confirm that you are 18 or older.')
          setLoading(false)
          return
        }
        if (password.length < 8) {
          setError('Password must be at least 8 characters.')
          setLoading(false)
          return
        }
        const { error: signUpError, needsVerification } = await signUp(email, password, {
          full_name: fullName || email.split('@')[0],
          role: selected,
          acceptedTerms: isAdult,
        })
        if (signUpError) {
          setError(signUpError)
          setLoading(false)
          return
        }
        if (needsVerification) {
          toast.success('Account created! Please check your email to verify your account, then sign in.')
          setIsSignUp(false)
          setLoading(false)
          return
        }
        toast.success('Account created! Taking you to your dashboard...')
        preventNavRef.current = true
        setReadyToNavigate(true)
        setSubmitCount((n) => n + 1)
        if (inviteCode) recordInviteUse(inviteCode)
      } else {
        try { localStorage.removeItem('dr_active_role') } catch { /* ignore */ }
        clearWorkspaceCookie()
        const { error: signInError } = await signIn(email, password)
        if (signInError) {
          const msg = signInError.toLowerCase()
          if (msg.includes('invalid login') || msg.includes('invalid credentials') || msg.includes('wrong password')) {
            const attempts = getLoginAttempts(email)
            const newCount = attempts.count + 1
            if (newCount >= MAX_ATTEMPTS) {
              const lockedUntil = Date.now() + LOCKOUT_MS
              setLoginAttempts(email, { count: newCount, lockedUntil })
              setLockoutRemaining(LOCKOUT_MS)
              setError(`Too many failed attempts. Account locked for 15 minutes.`)
            } else {
              setLoginAttempts(email, { count: newCount, lockedUntil: 0 })
              setError(`Invalid email or password. ${MAX_ATTEMPTS - newCount} attempts remaining.`)
            }
          } else if (msg.includes('email not confirmed')) {
            setError('Please verify your email first. Check your inbox.')
          } else {
            setError(signInError)
          }
          setLoading(false)
          return
        }
        clearLoginAttempts(email)
        preventNavRef.current = true
        setReadyToNavigate(true)
        setSubmitCount((n) => n + 1)
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleLinkedIn = async () => {
    setError(null)
    if (!selected) {
      setError('Please select a role (Job Seeker or Professional).')
      return
    }
    const { error } = await signInWithLinkedIn()
    if (error) setError(error)
  }

  return (
    <div className="legacy-mobile min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <h1 className="sr-only">Sign in to DirectRefer</h1>

      <div className="flex min-h-screen flex-col px-5 py-5 sm:px-8 lg:px-12 lg:py-8">
        <div>
          <Link to="/" className="inline-flex items-center gap-3 rounded-lg" aria-label="DirectRefer — Go to homepage">
            <svg viewBox="0 0 512 385" className="logo-mark h-8 w-auto shrink-0" aria-hidden="true">
              <image href="/logo-emblem.webp" width="512" height="385" />
            </svg>
            <span className="font-display text-[19px] font-bold tracking-tight text-foreground">DirectRefer</span>
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center py-8 lg:py-10">
          <div className="w-full max-w-[440px]">
            <div className="mb-7">
              <h2 className="text-[25px] font-semibold leading-tight tracking-tight text-foreground">
                {isSignUp ? 'Create your account' : 'Welcome back'}
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {isSignUp ? 'Join the referral network and start connecting.' : 'Sign in to your workspace to continue'}
              </p>
            </div>

            <form onSubmit={submit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-[22px] border border-[hsl(var(--error)/0.35)] bg-[hsl(var(--error)/0.08)] px-3.5 py-3 text-sm text-[hsl(var(--error))]">
                  <svg className="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="15" y1="9" x2="9" y2="15" />
                    <line x1="9" y1="9" x2="15" y2="15" />
                  </svg>
                  <span className="flex-1">{error}</span>
                  <button
                    type="button"
                    onClick={() => setError(null)}
                    className="-my-2.5 -mr-2.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg opacity-70 transition-opacity duration-150 hover:opacity-100"
                    aria-label="Dismiss error"
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              )}

              {lockoutRemaining > 0 && !error && (
                <div className="flex items-center gap-2 rounded-[22px] border border-[hsl(var(--warning)/0.35)] bg-[hsl(var(--warning)/0.08)] px-3.5 py-3 text-sm text-[hsl(var(--warning))]">
                  <Clock className="h-4 w-4 shrink-0" />
                  <span>Account locked due to too many attempts. Try again in {formatTimeRemaining(lockoutRemaining)}.</span>
                </div>
              )}

              {isSignUp && (
                <div className="space-y-1.5">
                  <Label className={LABEL_CLASS}>Full name</Label>
                  <Input
                    id="fullname"
                    type="text"
                    placeholder="Alex Morgan"
                    value={fullName}
                    onChange={(e) => { setFullName(e.target.value); if (error) setError(null) }}
                    className={FIELD_CLASS}
                  />
                  {inviteCode && (
                    <p className="flex items-center gap-1 text-xs text-[hsl(var(--success))]">
                      <CheckCircle2 className="h-3 w-3" /> You were invited by a colleague
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <Label className={LABEL_CLASS}>Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); if (error) setError(null) }}
                  className={FIELD_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className={LABEL_CLASS}>Password</Label>
                  {!isSignUp && (
                    <Link to="/forgot-password" className="inline-flex items-center text-[13px] font-medium text-muted-foreground underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline">
                      Forgot password?
                    </Link>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (error) setError(null) }}
                    className={cn(FIELD_CLASS, 'pr-11')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-[22px] text-muted-foreground transition-colors duration-150 hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <Label className={LABEL_CLASS}>I want to…</Label>
                <div className={cn('grid grid-cols-1 gap-2', ROLE_CARDS.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
                  {ROLE_CARDS.map((card) => {
                    const active = selected === card.role
                    return (
                      <button
                        key={card.role}
                        type="button"
                        onClick={() => { setSelected(card.role); setPickerTouched(true) }}
                        className={cn(
                          'group flex items-center gap-3 rounded-[22px] border px-3 py-2.5 text-left transition-colors duration-150 sm:flex-col sm:items-start sm:gap-2 sm:p-3',
                          active
                            ? 'border-primary bg-primary/[0.06]'
                            : 'border-[hsl(var(--surface-border))] bg-card hover:border-foreground/25',
                        )}
                      >
                        <div className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150',
                          active
                            ? 'border-primary/30 text-primary'
                            : 'border-[hsl(var(--surface-border))] text-muted-foreground group-hover:text-foreground',
                        )}>
                          <card.icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <span className={cn(
                            'block text-[13px] font-semibold leading-tight',
                            active ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground',
                          )}>
                            {card.label}
                          </span>
                          <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                            {card.description}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
                <p className="text-xs text-muted-foreground">You can switch roles later from your profile.</p>
              </div>

              {isSignUp && (
                <label className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={isAdult}
                    onChange={(e) => setIsAdult(e.target.checked)}
                    className="mt-0.5 h-4 min-h-0 w-4 shrink-0 rounded border-input accent-primary"
                  />
                  <span>
                    I am 18 or older and I agree to the{' '}
                    <Link to="/terms" className="text-foreground underline underline-offset-2 hover:text-primary">Terms</Link>{' '}and{' '}
                    <Link to="/privacy" className="text-foreground underline underline-offset-2 hover:text-primary">Privacy Policy</Link>.
                  </span>
                </label>
              )}

              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={loading || !selected || (!isSignUp && lockoutRemaining > 0)}
                  className={cn(
                    'h-11 w-full rounded-[22px] bg-primary text-[14.5px] font-semibold text-primary-foreground shadow-none',
                    'hover:bg-primary/90 hover:shadow-none',
                    'disabled:cursor-not-allowed disabled:opacity-50',
                  )}
                >
                  <span className="flex items-center justify-center">
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {loading ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
                    {!loading && selected ? ` as ${ROLE_META[selected].label}` : ''}
                  </span>
                </Button>
              </div>
            </form>

            <div className="mt-6 flex items-center gap-3">
              <Separator className="flex-1 bg-[hsl(var(--surface-border))]" />
              <span className="text-xs text-muted-foreground">or continue with</span>
              <Separator className="flex-1 bg-[hsl(var(--surface-border))]" />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className={GOOGLE_WRAP_CLASS}>
                <GoogleSignInButton onError={setError} disabled={loading || !selected} role={selected ?? undefined} />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handleLinkedIn}
                disabled={loading || !selected}
                className="h-11 rounded-[22px] border border-[hsl(var(--surface-border))] bg-card font-medium text-foreground shadow-none transition-colors duration-150 hover:border-foreground/25 hover:bg-card hover:text-foreground"
              >
                <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" fill="#0A66C2">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                </svg>
                LinkedIn
              </Button>
            </div>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              {isSignUp ? 'Already have an account?' : 'New to DirectRefer?'}{' '}
              <button
                type="button"
                onClick={() => { setIsSignUp(!isSignUp); setError(null) }}
                className="inline-flex min-h-[44px] items-center gap-1 px-2 font-semibold text-foreground underline-offset-4 transition-colors duration-150 hover:text-primary hover:underline"
              >
                {isSignUp ? 'Sign in' : (
                  <span className="inline-flex items-center gap-1">
                    Create an account <ArrowRight className="inline h-3.5 w-3.5" />
                  </span>
                )}
              </button>
            </p>

            <div className="mt-6 flex items-center justify-center gap-4">
              {[
                { icon: Shield, label: 'Encrypted connection' },
              ].map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Icon className="h-3 w-3" />
                  <span>{label}</span>
                </div>
              ))}
              <a href="mailto:support@directrefer.in" className="inline-flex items-center text-xs font-medium text-muted-foreground underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline">
                Support
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="hidden p-4 pl-0 lg:flex">
        <aside
          className="flex flex-1 flex-col justify-between gap-10 rounded-[22px] border border-[hsl(var(--surface-border))] bg-primary/[0.06] p-10 xl:p-14"
          style={{
            backgroundImage: 'radial-gradient(hsl(var(--border)) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        >
          <div className="max-w-[460px]">
            <p className="text-[34px] font-semibold leading-[1.1] tracking-tight text-foreground xl:text-[40px]">
              Get referred by someone who <span className="text-primary">works there.</span>
            </p>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              Find professionals at the companies you want to join, then send a short referral request.
            </p>
          </div>

          <ul className="max-w-[460px] divide-y divide-[hsl(var(--surface-border))] border-y border-[hsl(var(--surface-border))]">
            {PANEL_POINTS.map((point) => (
              <li key={point.title} className="py-3.5">
                <p className="text-[14.5px] font-semibold tracking-tight text-foreground">{point.title}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">{point.desc}</p>
              </li>
            ))}
          </ul>

          <div className="max-w-[460px] rounded-[24px] border border-[hsl(var(--surface-border))] bg-card p-5">
            <p className="text-[13px] font-semibold tracking-tight text-foreground">Referral pipeline</p>
            <div className="mt-4 flex items-start">
              {PIPELINE_STEPS.map((step, i) => (
                <div key={step.label} className="flex flex-1 items-start">
                  <div className="flex flex-1 flex-col items-center gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[22px] border border-[hsl(var(--surface-border))] text-muted-foreground">
                      <step.icon className="h-4 w-4" />
                    </div>
                    <span className="text-center text-xs font-medium leading-tight text-muted-foreground">{step.label}</span>
                  </div>
                  {i < PIPELINE_STEPS.length - 1 && (
                    <div className="mt-[18px] h-px flex-1 bg-[hsl(var(--surface-border))]" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
