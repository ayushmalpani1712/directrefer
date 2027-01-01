import { useMemo } from 'react'
import { Stats } from '@/components/ds'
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
    <div className="mt-5" data-kpi-strip>
      <Stats size="sm" items={items.map((k) => ({ label: k.label, value: k.value, href: k.href, linkLabel: `${k.value} ${k.label}` }))} />
    </div>
  )
}
