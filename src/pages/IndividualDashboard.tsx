import { lazy, Suspense, useMemo, useState } from 'react'
import { BrandLoader, SegmentedTabs, type SegmentedTab } from '@/components/ds'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { useCapabilities } from '@/hooks/useCapabilities'

const StudentDashboard = lazy(() => import('@/pages/StudentDashboard'))
const ProfessionalDashboard = lazy(() => import('@/pages/ProfessionalDashboard'))

type View = 'looking' | 'referring'

const KEY = 'dr_dashboard_view'

function readView(): View | null {
  try {
    const v = window.localStorage.getItem(KEY)
    return v === 'looking' || v === 'referring' ? v : null
  } catch {
    return null
  }
}

export default function IndividualDashboard() {
  const { requests } = useApp()
  const { user } = useAuth()
  const caps = useCapabilities()
  const [picked, setPicked] = useState<View | null>(readView)

  const received = useMemo(() => requests.filter((r) => r.professionalId === user?.id), [requests, user?.id])
  const sent = useMemo(() => requests.filter((r) => r.requesterId === user?.id), [requests, user?.id])
  const waiting = received.filter((r) => r.status === 'requested' || r.status === 'under_review').length
  const refers = caps.approvedProfessional || received.length > 0
  const natural: View = waiting > 0 || (caps.kind === 'professional' && sent.length === 0) ? 'referring' : 'looking'
  const view: View = refers ? picked ?? natural : 'looking'

  const tabs: SegmentedTab<View>[] = [
    { key: 'looking', label: 'My job search' },
    { key: 'referring', label: 'People I can refer', count: waiting || undefined },
  ]

  const choose = (next: View) => {
    setPicked(next)
    try {
      window.localStorage.setItem(KEY, next)
    } catch {
      return
    }
  }

  return (
    <div className="space-y-6">
      {refers && <SegmentedTabs label="Dashboard view" tabs={tabs} value={view} onChange={choose} stretch className="sm:max-w-md" />}
      <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center"><BrandLoader /></div>}>
        {view === 'referring' ? <ProfessionalDashboard /> : <StudentDashboard />}
      </Suspense>
    </div>
  )
}
