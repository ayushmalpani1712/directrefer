import { useEffect, useState, type ReactNode } from 'react'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { acceptTerms, fetchTermsStatus, type TermsStatus } from '@/lib/terms'
import { isImpersonating } from '@/lib/impersonation'
import { ConsentScreen } from '@/components/system/ConsentScreen'

export function TermsGate({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth()
  const { logout } = useApp()
  const userId = user?.id
  const [checked, setChecked] = useState<{ userId: string; status: TermsStatus } | null>(null)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    fetchTermsStatus(userId).then((status) => { if (!cancelled) setChecked({ userId, status }) })
    return () => { cancelled = true }
  }, [userId])

  const status = checked && checked.userId === userId ? checked.status : null

  if (status === 'needed' && userId && !isImpersonating()) {
    return (
      <ConsentScreen
        onAccept={async () => {
          const ok = await acceptTerms()
          if (ok) setChecked({ userId, status: 'accepted' })
          return ok
        }}
        onSignOut={async () => { await signOut(); logout() }}
      />
    )
  }
  return <>{children}</>
}
