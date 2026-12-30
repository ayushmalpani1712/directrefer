import { useCallback, useState } from 'react'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { saveShowOnFind } from '@/lib/profileSettings'

export function useStartReferring() {
  const { updateProfessional, toggleProfessionalOpenForReferrals } = useApp()
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)

  const start = useCallback(async (job: { company: string; domain?: string | null; title: string }): Promise<boolean> => {
    const company = job.company.trim()
    const title = job.title.trim()
    if (!user?.id || !company || !title || busy) return false
    setBusy(true)
    try {
      const saved = await updateProfessional(user.id, { company, companyDomain: job.domain ?? null, designation: title })
      const opened = saved && await toggleProfessionalOpenForReferrals(true)
      if (!opened) return false
      await saveShowOnFind(user.id, true)
      return true
    } finally {
      setBusy(false)
    }
  }, [user?.id, busy, updateProfessional, toggleProfessionalOpenForReferrals])

  return { start, busy }
}
