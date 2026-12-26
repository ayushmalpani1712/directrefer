import { BrandLoader } from '@/components/ds/BrandLoader'
import { useEffect, useState, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { motion } from 'framer-motion'
import { CheckCircle2, Loader2, Mail, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/Logo'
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
      <div className="flex min-h-screen items-center justify-center bg-primary">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="rounded-2xl bg-white p-10 text-center shadow-2xl">
          <div className="flex justify-center"><BrandLoader size="lg" label="Verifying your email" /></div>
          <h2 className="mt-6 text-xl font-bold">Verifying your email…</h2>
        </motion.div>
      </div>
    )
  }

  if (verified) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-primary">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="rounded-2xl bg-white p-10 text-center shadow-2xl">
          <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
          <h2 className="mt-6 text-xl font-bold">Email Verified!</h2>
          <p className="mt-2 text-sm text-muted-foreground">Redirecting to your dashboard…</p>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-primary">
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md rounded-2xl bg-white p-10 shadow-2xl">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
          <Mail className="h-8 w-8 text-primary" />
        </div>
        <h1 className="mt-6 text-center text-2xl font-bold">Verify your email</h1>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          We sent a verification link to<br />
          <span className="font-medium text-foreground">{userEmail || 'your email'}</span>
        </p>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Professionals must verify their email before accessing the platform. Check your inbox and click the verification link.
        </p>
        <Button onClick={handleResend} disabled={resending} className="mt-6 h-10 w-full rounded-lg bg-primary font-semibold">
          {resending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          {resending ? 'Sending…' : 'Resend verification email'}
        </Button>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Didn't receive it? Check your spam folder, or{' '}
          <button onClick={() => navigate('/login')} className="font-medium text-primary hover:underline">sign in with a different account</button>
        </p>
        <Button variant="ghost" onClick={() => navigate('/login')} className="mt-2 h-10 w-full rounded-lg text-muted-foreground">
          Skip for now
        </Button>
      </motion.div>
    </div>
  )
}
