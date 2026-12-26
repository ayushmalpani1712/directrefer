import { lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router'
import { BrandLoader, SegmentedTabs, type SegmentedTab } from '@/components/ds'
import { useCapabilities } from '@/hooks/useCapabilities'
import { indicatorsFor } from '@/lib/capabilities'
import { cn } from '@/lib/utils'

const StudentProfile = lazy(() => import('@/pages/StudentProfile'))
const ProfessionalProfile = lazy(() => import('@/pages/ProfessionalProfile'))

type Section = 'looking' | 'work'

const SECTIONS: SegmentedTab<Section>[] = [
  { key: 'looking', label: 'What I\'m Looking For' },
  { key: 'work', label: 'My Work' },
]

export default function IndividualProfile() {
  const [params, setParams] = useSearchParams()
  const caps = useCapabilities()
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs label="Profile sections" tabs={SECTIONS} value={section} onChange={choose} stretch className="w-full sm:w-auto sm:min-w-[380px]" />
        {indicators.length > 0 ? (
          <ul aria-label="What is switched on" className="flex flex-wrap gap-1.5">
            {indicators.map((i) => (
              <li
                key={i.key}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-xs font-medium',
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
      <div role="tabpanel" aria-label={section === 'work' ? 'My Work' : 'What I\'m Looking For'}>
        <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center"><BrandLoader /></div>}>
          {section === 'work' ? <ProfessionalProfile /> : <StudentProfile />}
        </Suspense>
      </div>
    </div>
  )
}
