export function referralFunnel(refs: { status: string | null }[]): { sent: number; accepted: number; conversionRate: number } {
  const sent = refs.length
  const accepted = refs.filter((r) => r.status === 'accepted').length
  return { sent, accepted, conversionRate: sent > 0 ? Math.round((accepted / sent) * 100) : 0 }
}

export function barPercent(value: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, (value / total) * 100))
}
