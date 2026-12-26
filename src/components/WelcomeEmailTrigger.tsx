import { useEffect } from 'react'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { sendWelcomeEmail, shouldTryWelcome } from '@/lib/email'

function read(store: 'local' | 'session', key: string): boolean {
  try {
    return (store === 'local' ? localStorage : sessionStorage).getItem(key) === '1'
  } catch {
    return false
  }
}

function mark(store: 'local' | 'session', key: string): void {
  try {
    (store === 'local' ? localStorage : sessionStorage).setItem(key, '1')
  } catch {
    return
  }
}

export function WelcomeEmailTrigger() {
  const { accountOrigin: role, roleLoaded } = useApp()
  const { user } = useAuth()
  const userId = user?.id
  const createdAt = user?.created_at

  useEffect(() => {
    if (!roleLoaded || !userId) return
    const key = `dr_welcome_mail_${userId}`
    if (!shouldTryWelcome({ role, createdAt, settled: read('local', key), triedThisVisit: read('session', key) })) return
    mark('session', key)
    void sendWelcomeEmail().then((result) => {
      if (result === 'sent' || result === 'settled') mark('local', key)
    })
  }, [role, roleLoaded, userId, createdAt])

  return null
}
