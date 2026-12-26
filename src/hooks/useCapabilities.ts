import { useEffect, useMemo, useState } from 'react'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { capabilitiesFor, primaryKind, type Capabilities } from '@/lib/capabilities'
import type { ProfileKind, Role } from '@/data/constants'
import { supabase } from '@/lib/supabase'
import { readCapabilities, rememberCapabilities } from '@/lib/capabilityMemory'

const reviewedByUser = new Map<string, boolean>()

export interface AccountView extends Capabilities {
  role: Role
  kind: ProfileKind | null
}

export function useCapabilities(): AccountView {
  const { role: realRole, viewingAs, accountOrigin, professionals, student, roleLoaded } = useApp()
  const { user, professionalVerified } = useAuth()
  const role: Role = realRole === 'admin' ? viewingAs : realRole
  const me = professionals.find((p) => p.id === user?.id)
  const userId = user?.id
  const [remembered] = useState(() => readCapabilities(userId))
  const [reviewed, setReviewed] = useState(() => (userId ? reviewedByUser.get(userId) ?? remembered?.reviewed ?? false : false))
  const [reviewKnown, setReviewKnown] = useState(() => (userId ? reviewedByUser.has(userId) : false))

  useEffect(() => {
    if (!userId || realRole !== 'individual') return
    const known = reviewedByUser.get(userId)
    if (known !== undefined) { setReviewed(known); setReviewKnown(true); return }
    let alive = true
    void supabase.from('users').select('profile_reviewed_at').eq('id', userId).maybeSingle().then(({ data, error }) => {
      if (error) return
      const value = !!data?.profile_reviewed_at
      reviewedByUser.set(userId, value)
      if (alive) { setReviewed(value); setReviewKnown(true) }
    })
    return () => { alive = false }
  }, [userId, realRole])

  const view = useMemo(() => {
    const origin = realRole === 'admin' ? null : accountOrigin
    const base = capabilitiesFor({
        role,
        origin,
        professionalVerified: realRole === 'individual' && professionalVerified,
        profileReviewed: realRole === 'individual' && reviewed,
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
  }, [role, realRole, accountOrigin, professionalVerified, reviewed, me?.company, me?.designation, me?.openForReferrals, student?.openToWork])

  const settled = roleLoaded && (realRole !== 'individual' || reviewKnown)

  useEffect(() => {
    if (!settled || !userId || realRole !== 'individual') return
    rememberCapabilities(userId, { approved: view.approvedProfessional, candidates: view.canViewCandidates, reviewed })
  }, [settled, userId, realRole, view.approvedProfessional, view.canViewCandidates, reviewed])

  return useMemo(() => {
    if (settled || !remembered || role !== 'individual') return view
    return {
      ...view,
      approvedProfessional: view.approvedProfessional || remembered.approved,
      canViewCandidates: view.canViewCandidates || remembered.candidates,
    }
  }, [settled, remembered, role, view])
}
