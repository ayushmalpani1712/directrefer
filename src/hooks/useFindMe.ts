import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'

const EVENT = 'dr-find-me'
const keyFor = (userId: string) => `dr-find-me-${userId}`
const declinedHere = new Set<string>()

function readDeclined(userId: string | undefined): boolean {
  if (!userId) return false
  if (declinedHere.has(userId)) return true
  try {
    return window.localStorage.getItem(keyFor(userId)) === 'no'
  } catch {
    return false
  }
}

export const FIND_ME_LABEL = 'Let professionals find me'
export const FIND_ME_DETAIL = 'Professionals and recruiters can see your profile and offer you a referral. You can turn this off any time in My Profile.'

export function useFindMe(): { needsAnswer: boolean; turnOn: () => Promise<boolean>; decline: () => void } {
  const { user } = useAuth()
  const { role, accountOrigin, student, roleLoaded, ownProfileLoaded, loading, toggleStudentOpenToWork } = useApp()
  const userId = user?.id
  const [declined, setDeclined] = useState(() => readDeclined(userId))

  useEffect(() => {
    setDeclined(readDeclined(userId))
    const sync = () => setDeclined(readDeclined(userId))
    window.addEventListener(EVENT, sync)
    return () => window.removeEventListener(EVENT, sync)
  }, [userId])

  const turnOn = useCallback(async () => {
    const ok = await toggleStudentOpenToWork(true)
    if (ok) toast.success('Professionals can now find you')
    return ok
  }, [toggleStudentOpenToWork])

  const decline = useCallback(() => {
    if (!userId) return
    declinedHere.add(userId)
    try {
      window.localStorage.setItem(keyFor(userId), 'no')
    } catch {
      setDeclined(true)
    }
    window.dispatchEvent(new Event(EVENT))
  }, [userId])

  const needsAnswer = !!userId && role === 'individual' && accountOrigin !== 'professional' && roleLoaded && ownProfileLoaded && !loading && !student.openToWork && !declined
  return { needsAnswer, turnOn, decline }
}
