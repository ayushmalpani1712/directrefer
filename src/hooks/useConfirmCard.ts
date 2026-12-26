import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { useApp } from '@/context/AppContext'
import { primaryKind } from '@/lib/capabilities'
import { useCompanies } from '@/hooks/useQueryHooks'
import { suggestCompanyFromEmail } from '@/lib/companyGuess'

const PENDING_KEY = 'dr_confirm_pending'
const DONE_KEY = 'dr_confirm_done'

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function writeFlag(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* ignore */
  }
}

export function useConfirmCard(): {
  pending: boolean
  name: string
  companyGuess: string | null
  confirm: () => Promise<void>
  dismiss: () => void
} {
  const { user } = useAuth()
  const { role, accountOrigin, professionals, student, updateProfessional, updateRecruiter } = useApp()
  const { data: companies } = useCompanies()
  const [pending, setPending] = useState(false)

  const suggestion = useMemo(
    () => (user?.email ? suggestCompanyFromEmail(user.email, companies ?? []) : null),
    [user?.email, companies],
  )

  useEffect(() => {
    if (!user) {
      setPending(false)
      return
    }
    if (!readFlag(PENDING_KEY)) return
    if (readFlag(DONE_KEY)) {
      writeFlag(PENDING_KEY, null)
      return
    }
    setPending(true)
  }, [user])

  const meta = user?.user_metadata ?? {}
  const name =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    student?.name ||
    professionals.find((p) => p.id === user?.id)?.name ||
    user?.email?.split('@')[0] ||
    ''
  const roleKey = primaryKind(role, accountOrigin) ?? 'student'

  const dismiss = useCallback(() => {
    writeFlag(PENDING_KEY, null)
    writeFlag(DONE_KEY, '1')
    setPending(false)
  }, [])

  const confirm = async () => {
    if (!user) return
    try {
      if (suggestion && roleKey === 'professional') {
        await updateProfessional(user.id, { company: suggestion.name })
      } else if (suggestion && roleKey === 'recruiter') {
        await Promise.resolve(updateRecruiter({ company_name: suggestion.name }))
      }
      toast.success('Profile confirmed — you can add more anytime')
    } catch {
      toast.error("Couldn't apply the suggestion — you can add it manually from your profile.")
    }
    dismiss()
  }

  return { pending: pending && !!user, name, companyGuess: suggestion?.name ?? null, confirm, dismiss }
}
