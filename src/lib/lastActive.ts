export type ActiveBucket = 'week' | 'month' | 'older' | 'unknown'

export function daysSinceActive(iso: string | null | undefined, now: number = Date.now()): number | null {
  if (!iso) return null
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return null
  return Math.max(0, Math.floor((now - then) / 86_400_000))
}

export function activeBucket(days: number | null | undefined): ActiveBucket {
  if (days === null || days === undefined) return 'unknown'
  if (days <= 7) return 'week'
  if (days <= 30) return 'month'
  return 'older'
}

export function activeLabel(days: number | null | undefined): string | null {
  const bucket = activeBucket(days)
  if (bucket === 'week') return days === 0 ? 'Active today' : 'Active this week'
  if (bucket === 'month') return 'Active this month'
  if (bucket === 'older') return 'Not active lately'
  return null
}

export function activeRank(days: number | null | undefined): number {
  const bucket = activeBucket(days)
  if (bucket === 'week') return 3
  if (bucket === 'month') return 2
  if (bucket === 'unknown') return 1
  return 0
}
