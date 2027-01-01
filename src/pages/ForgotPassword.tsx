import { useState } from 'react'
import { AuthFrame, BackToSignIn } from '@/components/public/AuthFrame'
import { toast } from 'sonner'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!email.trim()) {
      toast.error('Please enter your email')
      return
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      toast.error('Please enter a valid email address')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() })
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Failed to send reset email. Please try again.')
        return
      }
      setSent(true)
      toast.success(data.message || 'Reset link sent! Check your email.')
    } catch {
      toast.error('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <AuthFrame>
        <div role="status">
          <h1 className="t-title">Check your email</h1>
          <p className="t-sub mt-2">We sent a password reset link to <span className="break-words text-v3-ink">{email}</span>.</p>
          <p className="t-sub mt-4">Didn’t receive it? Check your spam folder, or <button type="button" onClick={() => { setSent(false); setEmail('') }} className="link">try a different email</button>.</p>
        </div>
        <BackToSignIn />
      </AuthFrame>
    )
  }

  return (
    <AuthFrame>
      <h1 className="t-title">Forgot your password?</h1>
      <p className="t-sub mt-2">Enter your email and we’ll send you a reset link.</p>
      <form onSubmit={handleSubmit} className="mt-8" noValidate>
        <label htmlFor="email" className="field-label">Email</label>
        <input id="email" type="email" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="field" autoFocus autoComplete="email" />
        <button type="submit" disabled={loading} className="btn-primary mt-4 w-full">{loading ? 'Sending…' : 'Send reset link'}</button>
      </form>
      <BackToSignIn />
    </AuthFrame>
  )
}
