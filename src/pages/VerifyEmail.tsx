import { BrandLoader } from '@/components/ds/BrandLoader'
import { useEffect, useState, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AuthFrame } from '@/components/public/AuthFrame'
import { supabase } from '@/lib/supabase'
import { useApp } from '@/context/AppContext'
import { ROLE_ROUTE, fromDbRole, type Role } from '@/data/constants'
import { toast } from 'sonner'

export default function VerifyEmail() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const userId = searchParams.get('uid')
  const emailParam = searchParams.get('email')?.trim() ?? ''
  const [verifying, setVerifying] = useState(!!token && !!userId)
  const [verified, setVerified] = useState(false)
  const [resending, setResending] = useState(false)
  const [userEmail, setUserEmail] = useState(emailParam)
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { setViewingAs } = useApp()

  const verifyToken = useCallback(async () => {
    if (!token || !userId) return
    setVerifying(true)
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser || authUser.id !== userId) {
        toast.error('Invalid verification link')
        setVerifying(false)
        return
      }

      const { error: updateError } = await supabase
        .from('users')
        .update({ email_verified: true })
        .eq('id', userId)

      if (updateError) {
        toast.error('Failed to verify email')
        setVerifying(false)
        return
      }

      setVerified(true)
      toast.success('Email verified! Redirecting…')
      setViewingAs('admin')
      const { data: { user: verifyUser } } = await supabase.auth.getUser()
      let redirectRoute: string | null = null
      if (verifyUser) {
        const { data: ur } = await supabase.from('users').select('role').eq('id', verifyUser.id).maybeSingle()
        const rawRole = ur?.role as string | undefined
        const mappedRole = rawRole ? fromDbRole(rawRole) : rawRole
        if (mappedRole && mappedRole in ROLE_ROUTE) redirectRoute = ROLE_ROUTE[mappedRole as Role]
      }
      redirectTimerRef.current = setTimeout(() => navigate(redirectRoute ?? '/login'), 2000)
    } catch {
      toast.error('Verification failed')
    } finally {
      setVerifying(false)
    }
  }, [token, userId, navigate, setViewingAs])

  // Cleanup redirect timer on unmount
  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (token && userId) {
      verifyToken()
    }
  }, [token, userId, verifyToken])

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setUserEmail(data.user.email)
    })
  }, [])

  const handleResend = async () => {
    setResending(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const email = user?.email || userEmail
      if (!email) {
        toast.error('Sign in first, then resend the verification email.')
        return
      }
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
      })
      if (error) {
        toast.error(error.message || 'Failed to resend verification email')
        return
      }
      toast.success('Verification email sent! Check your inbox.')
    } catch {
      toast.error('Failed to resend verification email')
    } finally {
      setResending(false)
    }
  }

  if (verifying) {
    return (
      <AuthFrame>
        <BrandLoader size="lg" label="Verifying your email" />
        <h1 className="t-title mt-6">Verifying your email…</h1>
      </AuthFrame>
    )
  }

  if (verified) {
    return (
      <AuthFrame>
        <div role="status">
          <h1 className="t-title">Email verified</h1>
          <p className="t-sub mt-2">Opening your dashboard…</p>
        </div>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame>
      <h1 className="t-title">Verify your email</h1>
      <p className="t-sub mt-2">We sent a verification link to <span className="break-words text-v3-ink">{userEmail || 'your email'}</span>.</p>
      <p className="t-sub mt-4">Professionals must verify their email before they can use the platform. Open your inbox and click the link.</p>
      <button type="button" onClick={handleResend} disabled={resending} className="btn-primary mt-8 w-full">{resending ? 'Sending…' : 'Resend verification email'}</button>
      <button type="button" onClick={() => navigate('/login')} className="btn-secondary mt-3 w-full">Skip for now</button>
      <p className="t-sub mt-4">Didn’t receive it? Check your spam folder, or <button type="button" onClick={() => navigate('/login')} className="link">sign in with a different account</button>.</p>
    </AuthFrame>
  )
}
