export type DateGroup = 'Today' | 'Yesterday' | 'This Week' | 'Earlier'

export function dateGroup(timeStr: string): DateGroup {
  const t = timeStr.toLowerCase().trim()
  if (t === 'just now' || /^\d+\s*(m|min|minutes?|h|hr|hours?)\s+ago$/.test(t)) return 'Today'
  if (t === 'yesterday') return 'Yesterday'
  if (/^\d+\s*days?\s+ago$/.test(t)) return 'This Week'
  return 'Earlier'
}
