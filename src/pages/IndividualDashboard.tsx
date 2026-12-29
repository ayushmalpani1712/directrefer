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
        {caps.approvedProfessional && <Skeleton className="h-[46px] w-full rounded-lg sm:max-w-md" />}
        <div className="space-y-2.5"><Skeleton className="h-7 w-56 max-w-[70%]" /><Skeleton className="h-4 w-72 max-w-[90%]" /></div>
        <Skeleton className="h-[74px] w-full rounded-card sm:hidden" />
        <Skeleton className="h-[112px] w-full rounded-lg" />
        <Skeleton className="h-[280px] w-full rounded-card" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {refers && <SegmentedTabs label="Dashboard view" tabs={tabs} value={view} onChange={choose} stretch className="sm:max-w-md" />}
      <Suspense fallback={<div className="flex min-h-[40vh] items-center justify-center"><BrandLoader /></div>}>
        {view === 'referring' ? <ProfessionalDashboard /> : <StudentDashboard />}
      </Suspense>
      {!refers && (
        <Link to="/app/talent" className="tap-target flex items-center justify-between gap-3 rounded-card border border-[hsl(var(--surface-border))] bg-[hsl(var(--surface))] px-4 py-3.5 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">Working somewhere? Give a referral</span>
            <span className="mt-0.5 block text-[13px] text-muted-foreground">Add your company and job title. No work email needed.</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      )}
    </div>
  )
}
