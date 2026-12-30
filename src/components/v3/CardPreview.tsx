import { useMemo } from 'react'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { CandidateCard, type DeckCandidate, ReferrerCard } from './PersonCard'

export function CardPreview({ section }: { section: 'looking' | 'work' }) {
  const { professionals, student } = useApp()
  const { user } = useAuth()
  const own = professionals.find((p) => p.id === user?.id)
  const candidate = useMemo<DeckCandidate>(() => ({
    id: user?.id ?? 'me',
    name: student.name,
    role: student.preferredRoles[0] ?? '',
    skills: student.skills,
    location: student.location,
    exp: 0,
    headline: student.headline,
    facts: {
      experience: student.experience,
      qualification: student.education[0]?.degree || undefined,
      college: student.education[0]?.school || undefined,
      projects: student.projects.map((p) => p.name).filter(Boolean).slice(0, 3),
      hasCertificate: student.certifications.length > 0,
      githubUrl: student.links.github || undefined,
      portfolioUrl: student.links.website || undefined,
    },
  }), [student, user?.id])
  const showWork = section === 'work'
  const ready = showWork ? Boolean(own?.company && own.designation) : Boolean(student.name)
  return (
    <details className="v3 rounded-lg border border-v3-edge bg-v3-surface" data-card-preview>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 text-sm text-v3-ink">
        <span>How others see your card</span>
        <span className="t-meta">{showWork ? 'When you give referrals' : 'When you ask for one'}</span>
      </summary>
      <div className="border-t border-v3-line p-4">
        {ready ? (
          <div className="mx-auto max-w-md rounded-lg border border-v3-edge">
            {showWork && own ? <ReferrerCard p={own} /> : <CandidateCard c={candidate} mySkills={[]} hasResume={Boolean(student.resumeFile)} />}
          </div>
        ) : (
          <p className="t-sub">{showWork ? 'Add your company and job title below to get a card.' : 'Add your name below to get a card.'}</p>
        )}
        <p className="t-meta mt-3">This updates when you save changes below. Empty details are left off the card.</p>
      </div>
    </details>
  )
}
