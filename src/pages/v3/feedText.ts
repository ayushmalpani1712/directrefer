export function replyText(hours: number | null | undefined): string {
  if (hours === null || hours === undefined) return 'no replies yet'
  if (hours < 24) {
    const h = Math.max(1, Math.round(hours))
    return `replies in ${h} hour${h === 1 ? '' : 's'}`
  }
  const d = Math.max(1, Math.round(hours / 24))
  return `replies in ${d} day${d === 1 ? '' : 's'}`
}

export function replyFact(p: { avgReplyHours: number | null; replyCount?: number | null; requestCount?: number | null }): string {
  if (p.avgReplyHours !== null && p.avgReplyHours !== undefined) return replyText(p.avgReplyHours)
  const replied = p.replyCount ?? 0
  if (replied <= 0) return ''
  const total = Math.max(replied, p.requestCount ?? replied)
  return `replied to ${replied} of ${total} request${total === 1 ? '' : 's'}`
}

export function nextMonthStart(now: Date = new Date()): string {
  return new Date(now.getFullYear(), now.getMonth() + 1, 1).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
