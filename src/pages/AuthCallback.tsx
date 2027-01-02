import { BrandLoader } from '@/components/ds/BrandLoader'
import { useEffect, useState, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router'
import { AuthFrame } from '@/components/public/AuthFrame'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/context/AuthContext'
import { useApp } from '@/context/AppContext'
import { ROLE_ROUTE, fromDbRole, type Role } from '@/data/constants'
import { takeReturnTo } from '@/lib/returnTo'
import { persistUTMEvent } from '@/lib/analytics'

async function getRoleRoute(): Promise<string | null> {
  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null
    const { data: userRow } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()
    const rawRole = userRow?.role as string | undefined
    const mappedRole = rawRole ? fromDbRole(rawRole) : rawRole
    if (mappedRole && mappedRole in ROLE_ROUTE) {
      const back = takeReturnTo()
      return mappedRole === 'individual' && back ? back : ROLE_ROUTE[mappedRole as Role]
    }
    return null
  } catch {
    return null
  }
}

export default function AuthCallback() {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const { user, loading, signInWithGoogleIdToken } = useAuth()
  const { setViewingAs } = useApp()
  const navigated = useRef(false)
  const handled = useRef(false)

  const goToDashboard = useCallback(async () => {
    if (navigated.current) return
    navigated.current = true
    setViewingAs('admin')
    const route = await getRoleRoute()
    if (route) navigate(route, { replace: true })
    else setError("We couldn't determine your account role. Please sign in again.")
  }, [navigate, setViewingAs])

  const idTokenRef = useRef<string | null>(null)
  const codeRef = useRef<string | null>(null)
  const isPopupRef = useRef(false)

  if (!handled.current) {
    handled.current = true

    const searchParams = new URLSearchParams(window.location.search)
    const hashStr = window.location.hash.substring(1)
    const queryStart = hashStr.indexOf('?')
    const hashParams = new URLSearchParams(queryStart >= 0 ? hashStr.substring(queryStart + 1) : hashStr)

    codeRef.current = searchParams.get('code') || hashParams.get('code')
    idTokenRef.current = hashParams.get('id_token')
    isPopupRef.current = !!window.opener

    if (idTokenRef.current || codeRef.current || hashParams.has('access_token')) {
      window.history.replaceState({}, '', window.location.pathname)
    }
  }

  useEffect(() => {
    const timeout = setTimeout(() => {
      setError('Login timed out. Please try again.')
    }, 10000)

    const idToken = idTokenRef.current
    const code = codeRef.current
    const isPopup = isPopupRef.current

    async function handleAuth() {
      try {
        if (idToken && isPopup) {
          const nonce = sessionStorage.getItem('google_oauth_nonce')
          sessionStorage.removeItem('google_oauth_nonce')
          try {
            window.opener!.postMessage({ type: 'google-oauth-id-token', idToken, nonce }, window.location.origin)
          } catch { /* ignore */ }
          clearTimeout(timeout)
          window.close()
          return
        }

        if (idToken && !isPopup) {
          const nonce = sessionStorage.getItem('google_oauth_nonce')
          sessionStorage.removeItem('google_oauth_nonce')
          const { error: signInError } = await signInWithGoogleIdToken(idToken, nonce || undefined)
          clearTimeout(timeout)
          if (signInError) {
            setError('Login failed. Please try again.')
            return
          }
          const { data: { user: authUser } } = await supabase.auth.getUser()
          persistUTMEvent(authUser?.id)
          goToDashboard()
          return
        }

        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
          clearTimeout(timeout)
          if (exchangeError) {
            const { data: existing } = await supabase.auth.getSession()
            if (existing.session) { goToDashboard(); return }
            setError('We could not sign you in from this link. If you just confirmed your email, it is confirmed. Sign in with your email and password to continue.')
            return
          }
          const { data: { user: authUser } } = await supabase.auth.getUser()
          persistUTMEvent(authUser?.id)
          goToDashboard()
          return
        }

        const { data } = await supabase.auth.getSession()
        clearTimeout(timeout)
        if (data.session) {
          goToDashboard()
          return
        }
        setError(new URLSearchParams(window.location.search + '&' + window.location.hash.slice(1)).get('error') ? 'Sign-in was cancelled or failed. Please try again.' : 'Login failed. Please try again.')
      } catch (err) {
        console.error('Auth callback error:', err)
        clearTimeout(timeout)
        setError('Login failed. Please try again.')
      }
    }

    handleAuth()

    return () => clearTimeout(timeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!loading && user && !navigated.current) {
      navigated.current = true
      setViewingAs('admin')
      getRoleRoute().then((route) => {
        if (route) navigate(route, { replace: true })
        else setError("We couldn't determine your account role. Please sign in again.")
      })
    }
  }, [user, loading, navigate, setViewingAs])

  if (error) {
    return (
      <AuthFrame>
        <h1 className="t-title">You are not signed in</h1>
        <p className="t-sub mt-2" role="alert">{error}</p>
        <button type="button" onClick={() => navigate('/login', { replace: true })} className="btn-primary mt-8 w-full">Return to sign in</button>
      </AuthFrame>
    )
  }

  return (
    <div className="v3 flex min-h-dvh flex-col items-center justify-center">
      <BrandLoader label="Signing you in" />
      <p className="t-sub mt-4">Signing you in…</p>
    </div>
  )
}
