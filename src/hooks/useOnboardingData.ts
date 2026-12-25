import { useMemo } from 'react'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import type { Role } from '@/data/constants'
import type { OnboardingData } from '@/lib/onboarding'

export function useOnboardingData(): { role: Role; realRole: Role; loaded: boolean; data: OnboardingData } {
  const { role: realRole, viewingAs, roleLoaded, ownProfileLoaded, loading, student, professionals, requests } = useApp()
  const { user } = useAuth()
  const role: Role = realRole === 'admin' ? viewingAs : realRole
  const me = professionals.find((p) => p.id === user?.id)
  const requestCount = useMemo(() => requests.filter((r) => r.requesterId === user?.id).length, [requests, user?.id])

  const data: OnboardingData =
    role === 'professional'
      ? {
          company: me?.company,
          jobTitle: me?.designation,
          bio: me?.bio,
          skills: me?.skills,
          openPositions: me?.openPositions,
          referralPolicy: me?.referralPolicy,
          openForReferrals: me?.openForReferrals,
        }
      : {
          name: student.name,
          headline: student.headline,
          skills: student.skills,
          experienceCount: student.experience?.length ?? 0,
          hasResume: !!student.resumeFile?.name,
          requestCount,
        }

  return { role, realRole, loaded: roleLoaded && !loading && ownProfileLoaded, data }
}
