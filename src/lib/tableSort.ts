export type SortDir = 'asc' | 'desc'

export function nextSort<K extends string>(current: { key: K; dir: SortDir }, clicked: K): { key: K; dir: SortDir } {
  if (current.key === clicked) return { key: clicked, dir: current.dir === 'asc' ? 'desc' : 'asc' }
  return { key: clicked, dir: 'asc' }
}
