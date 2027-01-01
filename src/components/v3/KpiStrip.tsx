import { useMemo } from 'react'
import { Link } from 'react-router'
import { useApp } from '@/context/AppContext'
import { useAuth } from '@/context/AuthContext'
import { useOnboardingData } from '@/hooks/useOnboardingData'
import { kpisFor } from '@/lib/kpis'
import { onboardingFor } from '@/lib/onboarding'

export function KpiStrip() {
  const { requests, professionals, loading } = useApp()
  const { user } = useAuth()
  const { kind, loaded, data } = useOnboardingData()
  const me = professionals.find((p) => p.id === user?.id)
  const items = useMemo(() => {
    const { items: steps } = onboardingFor(kind, data)
    const fields = loaded && steps.length ? { done: steps.filter((s) => s.done).length, total: steps.length } : undefined
    return kpisFor({ requests, userId: user?.id, me, fields })
  }, [requests, user?.id, me, kind, data, loaded])
  if (loading || items.length === 0) return null
  return (
    <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-1" data-kpi-strip>
      {items.map((k) => (
        <li key={k.key} className="min-w-0">
          <Link to={k.href} className="group flex min-h-11 items-center gap-2 rounded-sm sm:min-h-0">
            <span className="num text-base font-semibold leading-6 text-v3-ink">{k.value}</span>
            <span className="t-meta truncate group-hover:text-v3-ink">{k.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
