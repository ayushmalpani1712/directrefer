import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '@/context/AuthContext'
import { useApp } from '@/context/AppContext'
import GoogleSignInButton from '@/components/GoogleSignInButton'
import { LinkedInIcon } from '@/components/v3/brandIcons'
import { ROLE_META, ROLE_ROUTE, RECRUITER_VISIBLE, type Role } from '@/data/constants'
import { clearWorkspaceCookie } from '@/lib/utils'
import { captureUTMFromURL, storeUTMParams, persistUTMEvent } from '@/lib/analytics'
import { validateInviteCode, recordInviteUse } from '@/lib/invites'
import { clearLoginAttempts, formatTimeRemaining, getLoginAttempts, lockoutRemaining as remainingFor, recordFailedLogin, MAX_LOGIN_ATTEMPTS } from '@/lib/loginAttempts'
import { forgetLastLogin, readLastLogin, rememberLoginMethod } from '@/lib/lastLogin'
import { PreviewBar, usePreviewState } from '@/components/v3/preview'

const STATES = ['returning', 'loading', 'sent', 'error', 'limit'] as const
const STEPS = [
  { title: 'Find a person at the company', text: 'See who is active and what they need from you.' },
  { title: 'Send one clear request', text: 'Job, resume and a short note.' },
  { title: 'Follow it to the end', text: 'You always know where your request stands.' },
]
const EMAIL = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i

export default function Login() {
  const { signIn, signUp, signInWithLinkedIn } = useAuth()
  const { role, roleLoaded, roleUnknown, authed, setViewingAs } = useApp()
  const navigate = useNavigate()
  const { enabled, forced } = usePreviewState(STATES)
  const [selected, setSelected] = useState<Role>('individual')
  const [pickerTouched, setPickerTouched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [isAdult, setIsAdult] = useState(false)
  const [isSignUp, setIsSignUp] = useState(() => new URLSearchParams(window.location.search).get('mode') === 'signup')
  const [inviteCode, setInviteCode] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [emailError, setEmailError] = useState(false)
  const [verifyFor, setVerifyFor] = useState<string | null>(null)
  const [readyToNavigate, setReadyToNavigate] = useState(false)
  const [submitCount, setSubmitCount] = useState(0)
  const [lockout, setLockout] = useState(0)
  const [last, setLast] = useState(() => readLastLogin())
  const emailRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!email) { setLockout(0); return }
    const attempts = getLoginAttempts(email)
    if (attempts.lockedUntil <= Date.now()) { setLockout(0); return }
    setLockout(remainingFor(attempts.lockedUntil))
    const interval = window.setInterval(() => {
      const remaining = remainingFor(attempts.lockedUntil)
      setLockout(remaining)
      if (remaining <= 0) window.clearInterval(interval)
    }, 1000)
    return () => window.clearInterval(interval)
  }, [email, submitCount])

  useEffect(() => {
    const utm = captureUTMFromURL()
    storeUTMParams(utm)
    persistUTMEvent()
    const code = new URLSearchParams(window.location.search).get('invite')
    if (code) validateInviteCode(code).then((result) => { if (result.valid) setInviteCode(code) })
  }, [])

  useEffect(() => {
    if (!(authed && roleLoaded)) return
    if (roleUnknown) return
    if (!readyToNavigate && loading) return
    if (role === 'admin') {
      const target = pickerTouched ? selected : 'admin'
      setViewingAs(target)
      navigate(ROLE_ROUTE[target], { replace: true })
      return
    }
    if (pickerTouched && selected !== role) {
      setError(`This is a ${ROLE_META[role].label} account. It cannot open the ${ROLE_META[selected].label} workspace. Switch below, or create a ${ROLE_META[selected].label} account.`)
      return
    }
    navigate(ROLE_ROUTE[role], { replace: true })
  }, [readyToNavigate, submitCount, loading, authed, roleLoaded, roleUnknown, role, selected, pickerTouched, navigate, setViewingAs])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const address = email.trim()
    if (!EMAIL.test(address)) { setEmailError(true); emailRef.current?.focus(); return }
    setEmailError(false)
    if (!password) { setError('Enter your password.'); return }
    setLoading(true)
    try {
      if (isSignUp) {
        if (!isAdult) { setError('Please confirm that you are 18 or older.'); return }
        if (password.length < 8) { setError('Password must be at least 8 characters.'); return }
        const { error: signUpError, needsVerification } = await signUp(address, password, { full_name: fullName || address.split('@')[0], role: selected, acceptedTerms: isAdult })
        if (signUpError) { setError(signUpError); return }
        rememberLoginMethod('password')
        if (needsVerification) { setVerifyFor(address); setIsSignUp(false); return }
        setReadyToNavigate(true)
        setSubmitCount((n) => n + 1)
        if (inviteCode) recordInviteUse(inviteCode)
        return
      }
      const attempts = getLoginAttempts(address)
      if (attempts.lockedUntil > Date.now()) {
        setError(`Too many failed attempts. Try again in ${formatTimeRemaining(remainingFor(attempts.lockedUntil))}.`)
        return
      }
      try { localStorage.removeItem('dr_active_role') } catch { void 0 }
      clearWorkspaceCookie()
      const { error: signInError } = await signIn(address, password)
      if (signInError) {
        const msg = signInError.toLowerCase()
        if (msg.includes('invalid login') || msg.includes('invalid credentials') || msg.includes('wrong password')) {
          const result = recordFailedLogin(address)
          setError(result.locked ? 'Too many failed attempts. This email is locked for 15 minutes.' : `Wrong email or password. ${MAX_LOGIN_ATTEMPTS - result.count} attempts left.`)
          setSubmitCount((n) => n + 1)
        } else if (msg.includes('email not confirmed')) {
          setError('Please verify your email first. Check your inbox.')
        } else {
          setError(signInError)
        }
        return
      }
      clearLoginAttempts(address)
      rememberLoginMethod('password')
      setReadyToNavigate(true)
      setSubmitCount((n) => n + 1)
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const linkedIn = async () => {
    setError(null)
    rememberLoginMethod('linkedin')
    const { error: linkedInError } = await signInWithLinkedIn()
    if (linkedInError) setError(linkedInError)
  }

  const finishing = forced === 'loading' || (authed && !roleLoaded)
  const locked = forced === 'limit' || lockout > 0
  const shownError = forced === 'error' ? 'That sign-in did not work. Try again, or continue with Google.' : error
  const view = forced === 'sent' || verifyFor ? 'sent' : (forced === 'returning' || (last && (last.method === 'google' || last.method === 'linkedin') && forced === null)) ? 'returning' : 'form'
  const returning = last ?? { method: 'google' as const, name: undefined, email: undefined }
  const company = selected === 'recruiter'
  const google = (
    <GoogleSignInButton
      onError={setError}
      onStart={() => { rememberLoginMethod('google'); setError(null) }}
      disabled={loading || forced === 'loading'}
      role={selected}
      className="btn-primary w-full"
      label="Continue with Google"
      busyLabel="Opening Google…"
    />
  )

  return (
    <div className="v3 min-h-dvh">
      <h1 className="sr-only">Sign in to DirectRefer</h1>
      <main className="page page-solo flex min-h-dvh items-center py-12">
        <div className="grid w-full items-start gap-16 lg:grid-cols-2">
          <section className="hidden lg:block">
            <Link to="/" className="inline-flex items-center gap-2.5 text-base font-semibold tracking-tight text-v3-ink"><img src="/logo-emblem.webp" alt="" width={512} height={385} className="h-7 w-auto" />DirectRefer</Link>
            <p className="mt-12 max-w-sm text-2xl font-semibold tracking-tight text-v3-ink">Ask someone who already works there.</p>
            <ol className="list mt-8 max-w-sm">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-4 py-4">
                  <span className="t-meta w-4 pt-0.5">{i + 1}</span>
                  <div><p className="t-strong">{s.title}</p><p className="t-sub mt-1">{s.text}</p></div>
                </li>
              ))}
            </ol>
            <p className="t-meta mt-6">Free for everyone.</p>
          </section>

          <section className="mx-auto w-full max-w-sm lg:pt-[68px]">
            <Link to="/" className="inline-flex min-h-11 items-center gap-2.5 text-base font-semibold tracking-tight text-v3-ink lg:hidden"><img src="/logo-emblem.webp" alt="" width={512} height={385} className="h-7 w-auto" />DirectRefer</Link>

            {view === 'form' && (
              <div className="mt-4 lg:mt-0">
                <h2 className="t-title">{isSignUp ? 'Create an account' : 'Sign in or create an account'}</h2>
                <p className="t-sub mt-2">{finishing ? 'Finishing sign-in. This takes a few seconds.' : company ? 'Company account. Post jobs and hire.' : 'New or returning, it is the same step.'}</p>

                {shownError && <div className="notice mt-6" role="alert"><p className="notice-text">{shownError}</p></div>}
                {locked && !shownError && (
                  <div className="notice mt-6" role="status">
                    <p className="notice-text">Too many failed attempts for this email. You can try again in <span className="num">{formatTimeRemaining(forced === 'limit' ? 15 * 60 * 1000 : lockout)}</span>. Google and LinkedIn still work.</p>
                  </div>
                )}

                <div className="mt-8 grid gap-3">
                  {google}
                  <button type="button" className="btn-secondary w-full" disabled={loading || forced === 'loading'} onClick={linkedIn}><LinkedInIcon />Continue with LinkedIn</button>
                </div>

                <div className="my-6 flex items-center gap-3" role="separator">
                  <span className="rule" /><span className="t-meta">or</span><span className="rule" />
                </div>

                <form onSubmit={submit} noValidate>
                  {isSignUp && (
                    <div className="mb-3">
                      <label className="field-label" htmlFor="lg-name">Full name</label>
                      <input id="lg-name" className="field" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                      {inviteCode && <span className="field-help">You were invited by a colleague.</span>}
                    </div>
                  )}
                  <label className="field-label" htmlFor="lg-email">Email</label>
                  <input id="lg-email" ref={emailRef} type="email" inputMode="email" autoComplete="email" className="field" placeholder="you@example.com" value={email} disabled={forced === 'loading'} onChange={(e) => { setEmail(e.target.value); setEmailError(false); if (error) setError(null) }} aria-invalid={emailError} aria-describedby="lg-email-msg" />
                  {emailError && <span id="lg-email-msg" className="field-error">Enter a full email address, like name@example.com.</span>}
                  <div className="mt-3">
                    <label className="field-label" htmlFor="lg-password">Password</label>
                    <input id="lg-password" type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} className="field" value={password} onChange={(e) => { setPassword(e.target.value); if (error) setError(null) }} />
                    {isSignUp && <span className="field-help">At least 8 characters.</span>}
                  </div>
                  {isSignUp && (
                    <label className="mt-3 flex min-h-11 items-center gap-3 text-xs text-v3-mute">
                      <input type="checkbox" className="size-4 shrink-0 accent-[#4258b8]" checked={isAdult} onChange={(e) => setIsAdult(e.target.checked)} />
                      <span>I am 18 or older and I agree to the <Link to="/terms" className="link">Terms</Link> and <Link to="/privacy" className="link">Privacy Policy</Link>.</span>
                    </label>
                  )}
                  <button type="submit" className="btn-secondary mt-3 w-full" disabled={loading || forced === 'loading' || (!isSignUp && locked)}>
                    {loading ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in with email'}
                  </button>
                </form>
                <p className="mt-2 flex flex-wrap items-center justify-center gap-x-4 text-center">
                  <button type="button" className="link link-tap" onClick={() => { setIsSignUp(!isSignUp); setError(null) }}>{isSignUp ? 'I already have an account' : 'Create an account with email'}</button>
                  {!isSignUp && <Link to="/forgot-password" className="link link-tap">Forgot password?</Link>}
                </p>
              </div>
            )}

            {view === 'returning' && (
              <div className="mt-4 lg:mt-0">
                <h2 className="t-title">{returning.name ? `Welcome back, ${returning.name}` : 'Welcome back'}</h2>
                <p className="t-sub mt-2">You last signed in with {returning.method === 'linkedin' ? 'LinkedIn' : 'Google'}{returning.email ? ` as ${returning.email}` : ''}.</p>
                {shownError && <div className="notice mt-6" role="alert"><p className="notice-text">{shownError}</p></div>}
                <div className="mt-8 grid gap-3">
                  {returning.method === 'linkedin'
                    ? <button type="button" className="btn-primary w-full" onClick={linkedIn}><LinkedInIcon />Continue with LinkedIn</button>
                    : google}
                </div>
                <p className="mt-2 text-center"><button type="button" className="link link-tap" onClick={() => { forgetLastLogin(); setLast(null); if (forced) window.location.hash = 'live' }}>Use a different account</button></p>
              </div>
            )}

            {view === 'sent' && (
              <div className="mt-4 lg:mt-0" role="status">
                <h2 className="t-title">Check your inbox</h2>
                <p className="t-sub mt-2">We sent a link to <span className="text-v3-ink">{verifyFor ?? 'you@example.com'}</span> to confirm your email. Open it, then sign in here.</p>
                <p className="mt-6"><button type="button" className="link link-tap" onClick={() => { setVerifyFor(null); if (forced) window.location.hash = 'live' }}>Back to sign in</button></p>
              </div>
            )}

            {RECRUITER_VISIBLE && view === 'form' && (
              <p className="mt-6 text-center"><button type="button" className="link link-tap" onClick={() => { setSelected(company ? 'individual' : 'recruiter'); setPickerTouched(true); setError(null) }}>{company ? 'Use a personal account instead' : 'Hiring for a company? Use a company account'}</button></p>
            )}

            <p className="t-meta mt-8 border-t border-v3-line pt-4">By continuing you agree to the <Link to="/terms" className="link">Terms</Link> and <Link to="/privacy" className="link">Privacy Policy</Link>.</p>
          </section>
        </div>
      </main>
      <PreviewBar enabled={enabled} forced={forced} states={STATES} />
    </div>
  )
}
