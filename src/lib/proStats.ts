export function statValue(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

export function responseLabel(rate: number | null): string {
  return rate === null ? 'New' : `${Math.round(rate)}%`
}

export function replySpeed(hours: number | null): string | null {
  if (hours === null) return null
  if (hours <= 8) return 'Typically replies same day'
  if (hours <= 24) return 'Typically replies within a day'
  if (hours <= 48) return 'Typically replies within 2 days'
  return 'Typically replies within a week'
}

export function replyPromise(name: string, hours: number | null): string {
  if (hours === null) return `${name} will see your request in their inbox.`
  const h = Math.max(1, Math.round(hours))
  return `${name} typically replies within about ${h} hour${h === 1 ? '' : 's'}.`
}
