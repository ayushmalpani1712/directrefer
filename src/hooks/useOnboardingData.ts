import { useMemo } from 'react'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import type { ProfileKind, Role } from '@/data/constants'
import { primaryKind } from '@/lib/capabilities'
import type { OnboardingData } from '@/lib/onboarding'

export function useOnboardingData(): { role: Role; realRole: Role; kind: ProfileKind | null; loaded: boolean; data: OnboardingData; seekerData: OnboardingData; workData: OnboardingData } {
  const { role: realRole, viewingAs, roleLoaded, ownProfileLoaded, loading, student, professionals, requests, accountOrigin } = useApp()
  const { user } = useAuth()
  const role: Role = realRole === 'admin' ? viewingAs : realRole
  const me = professionals.find((p) => p.id === user?.id)
  const requestCount = useMemo(() => requests.filter((r) => r.requesterId === user?.id).length, [requests, user?.id])

  const kind = primaryKind(role, realRole === 'admin' ? null : accountOrigin)
  const workData: OnboardingData = {
    company: me?.company,
    jobTitle: me?.designation,
    bio: me?.bio,
    skills: me?.skills,
    openPositions: me?.openPositions,
    referralPolicy: me?.referralPolicy,
    openForReferrals: me?.openForReferrals,
  }
  const seekerData: OnboardingData = {
    name: student.name,
    headline: student.headline,
    skills: student.skills,
    experienceCount: student.experience?.length ?? 0,
    hasResume: !!student.resumeFile?.name,
    requestCount,
  }
  const data = kind === 'professional' ? workData : seekerData

  return { role, realRole, kind, loaded: roleLoaded && !loading && ownProfileLoaded, data, seekerData, workData }
}
