export const MIN_SAMPLE = 3

export function hasEnoughSamples(count: number | null | undefined): boolean {
  return typeof count === 'number' && count >= MIN_SAMPLE
}

export function skillFit(listed: string[] | undefined, wanted: string[] | undefined): string {
  if (!listed?.length || !wanted?.length) return ''
  const want = new Set(wanted.map((s) => s.trim().toLowerCase()).filter(Boolean))
  const shared = listed.filter((s) => want.has(s.trim().toLowerCase())).length
  return shared > 0 ? `${shared}/${listed.length} listed skills` : ''
}
