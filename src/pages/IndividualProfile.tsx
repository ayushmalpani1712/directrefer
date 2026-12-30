import { lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router'
import { BrandLoader, SegmentedTabs, type SegmentedTab } from '@/components/ds'
import { useCapabilities } from '@/hooks/useCapabilities'
import { indicatorsFor } from '@/lib/capabilities'
import { cn } from '@/lib/utils'
import { useApp } from '@/context/AppContext'
import { Skeleton } from '@/components/ds'
import { CardPreview } from '@/components/v3/CardPreview'

const StudentProfile = lazy(() => import('@/pages/StudentProfile'))
const ProfessionalProfile = lazy(() => import('@/pages/ProfessionalProfile'))

type Section = 'looking' | 'work'

const SECTIONS: SegmentedTab<Section>[] = [
  { key: 'looking', label: 'What I\'m Looking For' },
  { key: 'work', label: 'My Work' },
]

function ProfileLoading() {
  return (
    <div className="min-h-[70vh] space-y-6" role="status" aria-label="Loading profile">
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 shrink-0 rounded-full sm:size-[72px]" />
        <div className="min-w-0 flex-1 space-y-2.5"><Skeleton className="h-5 w-48 max-w-[70%]" /><Skeleton className="h-4 w-64 max-w-[90%]" /></div>
      </div>
      <Skeleton className="h-[72px] w-full rounded-2xl" />
      <Skeleton className="h-[320px] w-full rounded-lg" />
    </div>
  )
}

export default function IndividualProfile() {
  const [params, setParams] = useSearchParams()
  const caps = useCapabilities()
  const { ownProfileLoaded } = useApp()
  const { kind } = caps
  const indicators = indicatorsFor(caps)
  const asked = params.get('section')
  const section: Section = asked === 'work' || asked === 'looking' ? asked : kind === 'professional' ? 'work' : 'looking'

  const choose = (next: Section) => {
    const copy = new URLSearchParams(params)
    copy.set('section', next)
    setParams(copy, { replace: true })
  }

  return (
    <div className="space-y-5">
      <div className="flex min-h-[46px] flex-wrap items-center justify-between gap-3">
        <SegmentedTabs label="Profile sections" tabs={SECTIONS} value={section} onChange={choose} stretch className="w-full sm:w-auto sm:min-w-[380px]" />
        {!ownProfileLoaded ? (
          <Skeleton className="h-6 w-44 rounded-full" />
        ) : indicators.length > 0 ? (
          <ul aria-label="What is switched on" className="flex flex-wrap gap-1.5">
            {indicators.map((i) => (
              <li
                key={i.key}
                className={cn(
                  'rounded-md border px-2.5 py-1 text-xs font-medium',
                  i.tone === 'primary' ? 'border-primary/30 bg-primary/10 text-foreground' : 'border-success/30 bg-success/10 text-foreground',
                )}
              >
                {i.label}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">Private. Nobody can find you in search until you switch it on.</p>
        )}
      </div>
      {ownProfileLoaded && <CardPreview section={section} />}
      <div role="tabpanel" aria-label={section === 'work' ? 'My Work' : 'What I\'m Looking For'}>
        <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center"><BrandLoader /></div>}>
          {!ownProfileLoaded ? <ProfileLoading /> : section === 'work' ? <ProfessionalProfile /> : <StudentProfile />}
        </Suspense>
      </div>
    </div>
  )
}
