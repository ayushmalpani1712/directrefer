import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '@/context/AuthContext'
import { useApp } from '@/context/AppContext'
import { AuthFrame } from '@/components/public/AuthFrame'
import GoogleSignInButton from '@/components/GoogleSignInButton'
import { LinkedInIcon } from '@/components/v3/brandIcons'
import { ROLE_META, ROLE_ROUTE, RECRUITER_VISIBLE, type Role } from '@/data/constants'
import { clearWorkspaceCookie } from '@/lib/utils'
import { captureUTMFromURL, storeUTMParams, persistUTMEvent } from '@/lib/analytics'
import { validateInviteCode, recordInviteUse } from '@/lib/invites'
import { clearLoginAttempts, formatTimeRemaining, getLoginAttempts, lockoutRemaining as remainingFor, recordFailedLogin, MAX_LOGIN_ATTEMPTS } from '@/lib/loginAttempts'
import { forgetLastLogin, readLastLogin, rememberLoginMethod } from '@/lib/lastLogin'
import { PreviewBar, usePreviewState } from '@/components/v3/preview'
import { clearReturnTo, readReturnLabel, readReturnTo, returnSearchTerm } from '@/lib/returnTo'

type FieldErrors = { name?: string; email?: string; password?: string; adult?: string }

const STATES = ['returning', 'loading', 'sent', 'error', 'limit'] as const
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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [returnTo] = useState(() => readReturnTo())
  const wanted = returnSearchTerm(returnTo)
  const [asking] = useState(() => readReturnLabel())
  const askingOne = Boolean(returnTo && returnTo.includes('/request-referral/'))
  const [verifyFor, setVerifyFor] = useState<string | null>(null)
  const [readyToNavigate, setReadyToNavigate] = useState(false)
  const [submitCount, setSubmitCount] = useState(0)
  const [lockout, setLockout] = useState(0)
  const [last, setLast] = useState(() => readLastLogin())
  const formRef = useRef<HTMLFormElement>(null)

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
    const back = role === 'individual' ? returnTo : null
    clearReturnTo()
    navigate(back ?? ROLE_ROUTE[role], { replace: true })
  }, [readyToNavigate, submitCount, loading, authed, roleLoaded, roleUnknown, role, selected, pickerTouched, navigate, setViewingAs, returnTo])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const address = email.trim()
    const found: FieldErrors = {}
    if (isSignUp && !fullName.trim()) found.name = 'Enter your name.'
    if (!EMAIL.test(address)) found.email = 'Enter a full email address, like name@example.com.'
    if (!password) found.password = isSignUp ? 'Choose a password with at least 8 characters.' : 'Enter your password.'
    else if (isSignUp && password.length < 8) found.password = 'This password is too short. Use at least 8 characters.'
    if (isSignUp && !isAdult) found.adult = 'Tick this box to continue.'
    setFieldErrors(found)
    const first = (['name', 'email', 'password', 'adult'] as const).find((k) => found[k])
    if (first) { formRef.current?.querySelector<HTMLInputElement>(`#lg-${first}`)?.focus(); return }
    setLoading(true)
    try {
      if (isSignUp) {
        const { error: signUpError, needsVerification } = await signUp(address, password, { full_name: fullName.trim(), role: selected, acceptedTerms: isAdult })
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

  const clearField = (key: keyof FieldErrors) => setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev))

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
    <AuthFrame preview={<PreviewBar enabled={enabled} forced={forced} states={STATES} />}>
            <h1 className="sr-only">Sign in to DirectRefer</h1>
            {view === 'form' && (
              <div>
                <h2 className="t-title">{isSignUp ? 'Create an account' : 'Sign in or create an account'}</h2>
                <p className="t-sub mt-2">{finishing ? 'Finishing sign-in. This takes a few seconds.' : company ? 'Company account. Post jobs and hire.' : returnTo ? (askingOne ? `To ask ${asking || 'this person'} for a referral, ${isSignUp ? 'create a free account' : 'sign in or create a free account'}. Your choice is kept.` : wanted ? `To see professionals for “${wanted}”, ${isSignUp ? 'create a free account' : 'sign in or create a free account'}. Your search is kept.` : `To see who can refer you, ${isSignUp ? 'create a free account' : 'sign in or create a free account'}.`) : isSignUp ? 'Free for job seekers. It takes about a minute.' : 'New or returning, it is the same step.'}</p>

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

                <form ref={formRef} onSubmit={submit} noValidate>
                  {isSignUp && (
                    <div className="mb-3">
                      <label className="field-label" htmlFor="lg-name">Full name</label>
                      <input id="lg-name" className="field" autoComplete="name" value={fullName} onChange={(e) => { setFullName(e.target.value); clearField('name') }} aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? 'lg-name-msg' : undefined} />
                      {fieldErrors.name && <span id="lg-name-msg" className="field-error">{fieldErrors.name}</span>}
                      {inviteCode && <span className="field-help">You were invited by a colleague.</span>}
                    </div>
                  )}
                  <label className="field-label" htmlFor="lg-email">Email</label>
                  <input id="lg-email" type="email" inputMode="email" autoComplete="email" className="field" placeholder="you@example.com" value={email} disabled={forced === 'loading'} onChange={(e) => { setEmail(e.target.value); clearField('email'); if (error) setError(null) }} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'lg-email-msg' : undefined} />
                  {fieldErrors.email && <span id="lg-email-msg" className="field-error">{fieldErrors.email}</span>}
                  <div className="mt-3">
                    <label className="field-label" htmlFor="lg-password">Password</label>
                    <input id="lg-password" type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} className="field" value={password} onChange={(e) => { setPassword(e.target.value); clearField('password'); if (error) setError(null) }} aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? 'lg-password-msg' : undefined} />
                    {fieldErrors.password ? <span id="lg-password-msg" className="field-error">{fieldErrors.password}</span> : isSignUp && <span className="field-help">At least 8 characters.</span>}
                  </div>
                  {isSignUp && (
                    <div className="mt-3">
                      <label className="flex min-h-11 items-center gap-3 text-[13px] leading-[18px] text-v3-mute">
                        <input id="lg-adult" type="checkbox" className="size-4 shrink-0 accent-[var(--v3-brand)]" checked={isAdult} onChange={(e) => { setIsAdult(e.target.checked); clearField('adult') }} aria-invalid={Boolean(fieldErrors.adult)} aria-describedby={fieldErrors.adult ? 'lg-adult-msg' : undefined} />
                        <span>I am 18 or older and I agree to the <Link to="/terms" className="link">Terms</Link> and <Link to="/privacy" className="link">Privacy Policy</Link>.</span>
                      </label>
                      {fieldErrors.adult && <span id="lg-adult-msg" className="field-error !mt-0">{fieldErrors.adult}</span>}
                    </div>
                  )}
                  <button type="submit" className="btn-secondary mt-3 w-full" disabled={loading || forced === 'loading' || (!isSignUp && locked)}>
                    {loading ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in with email'}
                  </button>
                </form>
                {!isSignUp && <p className="mt-1 text-center"><Link to="/forgot-password" className="link link-tap">Forgot password?</Link></p>}
                <p className="mt-3 rounded-xl border border-v3-line px-4 py-1 text-center text-sm text-v3-mute">
                  {isSignUp ? 'Have an account? ' : 'New here? '}
                  <button type="button" className="link link-tap font-semibold text-v3-ink" onClick={() => { setIsSignUp(!isSignUp); setError(null); setFieldErrors({}) }}>{isSignUp ? 'Sign in instead' : 'Create an account with email'}</button>
                </p>
              </div>
            )}

            {view === 'returning' && (
              <div>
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
              <div role="status">
                <h2 className="t-title">Check your inbox</h2>
                <p className="t-sub mt-2">We sent a link to <span className="text-v3-ink">{verifyFor ?? 'you@example.com'}</span> to confirm your email. Open it on this device to be signed in. If that does not happen, sign in here after you open it.{returnTo ? ' Your choice is kept.' : ''}</p>
                <p className="mt-6"><button type="button" className="link link-tap" onClick={() => { setVerifyFor(null); if (forced) window.location.hash = 'live' }}>Back to sign in</button></p>
              </div>
            )}

            {RECRUITER_VISIBLE && view === 'form' && (
              <p className="mt-6 text-center"><button type="button" className="link link-tap" onClick={() => { setSelected(company ? 'individual' : 'recruiter'); setPickerTouched(true); setError(null) }}>{company ? 'Use a personal account instead' : 'Hiring for a company? Use a company account'}</button></p>
            )}

            <p className="t-meta mt-8 border-t border-v3-line pt-4">By continuing you agree to the <Link to="/terms" className="link">Terms</Link> and <Link to="/privacy" className="link">Privacy Policy</Link>.</p>
    </AuthFrame>
  )
}
