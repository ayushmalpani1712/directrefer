import { useEffect, useState } from 'react'
import { SkeletonRows, Timeline } from '@/components/ds'
import type { ReferralRequest } from '@/data/constants'
import type { ReferralActor } from '@/lib/referralFlow'
import { referralTimeline } from '@/lib/referralTimeline'

type HistoryRow = { new_value: string; created_at: string }

const cache = new Map<string, { status: string; rows: HistoryRow[] }>()

function formatAt(iso?: string) {
  if (!iso) return undefined
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return undefined
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
}

export function ReferralTimeline({ r, actor, otherName, company }: { r: ReferralRequest; actor: ReferralActor; otherName?: string; company?: string }) {
  const hit = cache.get(r.id)
  const [history, setHistory] = useState<HistoryRow[] | null>(hit && hit.status === r.status ? hit.rows : null)

  useEffect(() => {
    const cached = cache.get(r.id)
    if (cached && cached.status === r.status) {
      setHistory(cached.rows)
      return
    }
    let alive = true
    import('@/lib/v2/state-history')
      .then(({ getEntityHistory }) => getEntityHistory('referral', r.id))
      .then((rows) => rows.map((h) => ({ new_value: h.new_value, created_at: h.created_at })))
      .catch(() => [] as HistoryRow[])
      .then((rows) => {
        cache.set(r.id, { status: r.status, rows })
        if (alive) setHistory(rows)
      })
    return () => { alive = false }
  }, [r.id, r.status])

  if (history === null) return <SkeletonRows rows={3} />

  const steps = referralTimeline({
    status: r.status,
    createdAt: r.createdAt,
    history,
    actor,
    ctx: { name: otherName?.split(' ')[0], company },
  }).map((s) => ({ ...s, at: formatAt(s.at) }))

  return <Timeline steps={steps} />
}
