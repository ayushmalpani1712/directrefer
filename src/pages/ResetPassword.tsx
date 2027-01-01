import { BrandLoader } from '@/components/ds/BrandLoader'
import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Eye, EyeOff } from 'lucide-react'
import { AuthFrame, BackToSignIn } from '@/components/public/AuthFrame'
import { toast } from 'sonner'
import { isPwnedPassword } from '@/lib/hibp'

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0
  if (pw.length >= 8) score++
  if (pw.length >= 12) score++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++
  if (/\d/.test(pw)) score++
  if (/[^a-zA-Z0-9]/.test(pw)) score++
  if (score <= 1) return { score, label: 'Weak', color: 'bg-v3-bad' }
  if (score <= 2) return { score, label: 'Fair', color: 'bg-v3-warn' }
  if (score <= 3) return { score, label: 'Good', color: 'bg-v3-brand' }
  return { score, label: 'Strong', color: 'bg-v3-brand' }
}

export default function ResetPassword() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [verifying, setVerifying] = useState(true)
  const [resetToken, setResetToken] = useState('')
  const tokenValid = useRef(false)

  useEffect(() => {
    const handleRecovery = async () => {
      const token = searchParams.get('token')
      if (token) {
        setResetToken(token)
        tokenValid.current = true
        setVerifying(false)
        window.history.replaceState({}, '', '/reset-password')
        return
      }

      const hash = window.location.hash
      if (hash && hash.includes('type=recovery')) {
        setError('This type of reset link is no longer supported. Please request a new one.')
        setVerifying(false)
        return
      }

      setError('No reset token found. Please request a new link from the login page.')
      setVerifying(false)
    }

    handleRecovery()
  }, [searchParams])

  const strength = getPasswordStrength(password)
  const passwordsMatch = password.length > 0 && password === confirmPassword

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!password || !confirmPassword) {
      toast.error('Please fill in both fields')
      return
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters')
      return
    }
    if (password.length > 72) {
      toast.error('Password must be 72 characters or fewer')
      return
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match')
      return
    }
    setLoading(true)
    try {
      if (await isPwnedPassword(password)) {
        toast.error('This password has appeared in a data breach. Please choose a different one.')
        return
      }
      const res = await fetch('/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, password })
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        toast.error(data.error || 'Failed to update password. Please try again.')
        return
      }

      setSuccess(true)
      toast.success('Password updated!')
    } catch {
      toast.error('Failed to update password. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (error) {
    return (
      <AuthFrame>
        <h1 className="t-title">This reset link does not work</h1>
        <p className="t-sub mt-2" role="alert">{error}</p>
        <Link to="/forgot-password" className="btn-primary mt-8 w-full">Request a new link</Link>
        <BackToSignIn />
      </AuthFrame>
    )
  }

  if (success) {
    return (
      <AuthFrame>
        <div role="status">
          <h1 className="t-title">Password updated</h1>
          <p className="t-sub mt-2">Your password has been changed. You can sign in with it now.</p>
        </div>
        <button type="button" onClick={() => navigate('/login', { replace: true })} className="btn-primary mt-8 w-full">Sign in with new password</button>
      </AuthFrame>
    )
  }

  if (verifying) {
    return (
      <AuthFrame>
        <BrandLoader size="lg" label="Verifying reset link" />
        <h1 className="t-title mt-6">Verifying reset link…</h1>
        <p className="t-sub mt-2">This won’t take long.</p>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame>
      <h1 className="t-title">Set a new password</h1>
      <p className="t-sub mt-2">Choose a strong password for your account.</p>
      <form onSubmit={handleSubmit} className="mt-8">
        <label htmlFor="password" className="field-label">New password</label>
        <div className="relative">
          <input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} className="field !pr-12" autoFocus autoComplete="new-password" aria-describedby="password-help" />
          <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-0 top-0 inline-flex size-11 items-center justify-center rounded-md text-v3-mute hover:text-v3-ink">
            {showPassword ? <EyeOff className="size-[18px]" strokeWidth={1.75} aria-hidden /> : <Eye className="size-[18px]" strokeWidth={1.75} aria-hidden />}
          </button>
        </div>
        {password.length > 0 && (
          <div className="mt-2 flex gap-1" aria-hidden>
            {Array.from({ length: 5 }).map((_, i) => <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < strength.score ? strength.color : 'bg-v3-line'}`} />)}
          </div>
        )}
        <p id="password-help" className="field-help" aria-live="polite">{password.length > 0 ? `Password strength: ${strength.label}` : 'At least 8 characters.'}</p>
        <div className="mt-4">
          <label htmlFor="confirm" className="field-label">Confirm password</label>
          <input id="confirm" type={showPassword ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="field" autoComplete="new-password" aria-invalid={confirmPassword.length > 0 && !passwordsMatch} aria-describedby="confirm-help" />
          <p id="confirm-help" aria-live="polite" className={confirmPassword.length > 0 && !passwordsMatch ? 'field-error' : 'field-help'}>{confirmPassword.length === 0 ? '' : passwordsMatch ? 'Passwords match.' : 'Passwords do not match.'}</p>
        </div>
        <button type="submit" disabled={loading || !password || !confirmPassword || !passwordsMatch} className="btn-primary mt-5 w-full">{loading ? 'Updating…' : 'Update password'}</button>
      </form>
      <BackToSignIn />
    </AuthFrame>
  )
}
