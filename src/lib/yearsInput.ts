export function parseYearsInput(raw: string): number | null {
  const value = raw.trim()
  if (!value) return 0
  if (!/^\d{1,2}$/.test(value)) return null
  const years = Number(value)
  return years <= 60 ? years : null
}
