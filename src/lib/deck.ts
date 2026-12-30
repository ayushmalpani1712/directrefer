export const MAX_TILT = 6
export const SWIPE_AT = 96

export type DeckAction = 'pass' | 'shortlist'
export type DeckKey = DeckAction | 'inspect' | 'undo'
export interface DeckMove { id: string; action: DeckAction }

export function currentCard<T extends { id: string }>(items: T[], moves: DeckMove[]): T | undefined {
  const seen = new Set(moves.map((m) => m.id))
  return items.find((item) => !seen.has(item.id))
}

export function seenCount<T extends { id: string }>(items: T[], moves: DeckMove[]): number {
  const seen = new Set(moves.map((m) => m.id))
  return items.filter((item) => seen.has(item.id)).length
}

export function addMove(moves: DeckMove[], id: string, action: DeckAction): DeckMove[] {
  return [...moves.filter((m) => m.id !== id), { id, action }]
}

export function undoMove(moves: DeckMove[]): { moves: DeckMove[]; undone: DeckMove | null } {
  if (moves.length === 0) return { moves, undone: null }
  return { moves: moves.slice(0, -1), undone: moves[moves.length - 1] }
}

export function tiltFor(dx: number, width: number): number {
  if (!width) return 0
  const tilt = (dx / width) * MAX_TILT * 2
  return Math.max(-MAX_TILT, Math.min(MAX_TILT, tilt))
}

export function dragAction(dx: number): DeckAction | null {
  if (dx <= -SWIPE_AT) return 'pass'
  if (dx >= SWIPE_AT) return 'shortlist'
  return null
}

export function keyAction(key: string): DeckKey | null {
  if (key === 'ArrowLeft') return 'pass'
  if (key === 'ArrowRight') return 'shortlist'
  if (key === 'Enter') return 'inspect'
  if (key === 'z' || key === 'Z') return 'undo'
  return null
}

export type FindView = 'list' | 'cards'
const VIEW_KEY = 'dr_find_view'

export function readFindView(): FindView {
  try { return localStorage.getItem(VIEW_KEY) === 'cards' ? 'cards' : 'list' } catch { return 'list' }
}

export function saveFindView(view: FindView): void {
  try { localStorage.setItem(VIEW_KEY, view) } catch { return }
}
