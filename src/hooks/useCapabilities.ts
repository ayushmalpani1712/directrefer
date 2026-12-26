import { useMemo } from 'react'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { capabilitiesFor, primaryKind, type Capabilities } from '@/lib/capabilities'
import type { ProfileKind, Role } from '@/data/constants'

export interface AccountView extends Capabilities {
  role: Role
  kind: ProfileKind | null
}

export function useCapabilities(): AccountView {
  const { role: realRole, viewingAs, accountOrigin, professionals, student } = useApp()
  const { user, professionalVerified } = useAuth()
  const role: Role = realRole === 'admin' ? viewingAs : realRole
  const me = professionals.find((p) => p.id === user?.id)
  return useMemo(() => {
    const origin = realRole === 'admin' ? null : accountOrigin
    const base = capabilitiesFor({
        role,
        origin,
        professionalVerified: realRole === 'individual' && professionalVerified,
        company: me?.company,
        jobTitle: me?.designation,
        acceptsReferrals: me?.openForReferrals,
        openToOpportunities: student?.openToWork,
    })
    return {
      role,
      kind: primaryKind(role, origin),
      ...base,
      canViewCandidates: realRole === 'admin' || base.canViewCandidates,
    }
  }, [role, realRole, accountOrigin, professionalVerified, me?.company, me?.designation, me?.openForReferrals, student?.openToWork])
}
