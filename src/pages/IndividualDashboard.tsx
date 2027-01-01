import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { BrandLoader, SegmentedTabs, Skeleton, type SegmentedTab } from '@/components/ds'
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
  const { requests, requestsLoaded, roleLoaded } = useApp()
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

  if (!roleLoaded || !requestsLoaded) {
    return (
      <div className="min-h-[70vh] space-y-6" role="status" aria-label="Loading dashboard">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="w-72 max-w-full space-y-3"><Skeleton className="h-7 w-4/5" /><Skeleton className="h-3.5 w-full" /></div>
          <Skeleton className="h-12 w-full sm:w-64" />
        </div>
        {caps.approvedProfessional && <Skeleton className="h-11 w-72 max-w-full" />}
        <Skeleton className="h-[132px] w-full !rounded-card" />
        <Skeleton className="h-[320px] w-full !rounded-card" />
      </div>
    )
  }

  const switcher = refers ? <SegmentedTabs label="Dashboard view" tabs={tabs} value={view} onChange={choose} /> : undefined

  return (
    <div className="space-y-5">
      <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center"><BrandLoader /></div>}>
        {view === 'referring' ? <ProfessionalDashboard tabs={switcher} /> : <StudentDashboard tabs={switcher} />}
      </Suspense>
      {!refers && (
        <Link to="/app/talent" viewTransition className="surface surface-interactive focus-ring group flex items-center justify-between gap-3 px-4 py-4 sm:px-5">
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-foreground">Working somewhere? Give a referral</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">Add your company and job title. No work email needed.</span>
          </span>
          <ChevronRight className="size-[18px] shrink-0 text-v3-field transition-transform duration-base group-hover:translate-x-0.5" strokeWidth={1.75} aria-hidden />
        </Link>
      )}
    </div>
  )
}
