import { describe, expect, it } from 'vitest'
import { MAX_TILT, SWIPE_AT, addMove, currentCard, dragAction, keyAction, seenCount, tiltFor, undoMove } from './deck'

const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

describe('deck', () => {
  it('shows the first card nobody has acted on', () => {
    expect(currentCard(items, [])?.id).toBe('a')
    expect(currentCard(items, [{ id: 'a', action: 'pass' }])?.id).toBe('b')
    expect(currentCard(items, items.map((i) => ({ id: i.id, action: 'pass' as const })))).toBeUndefined()
  })

  it('keeps working when the list changes under it', () => {
    const moves = [{ id: 'a', action: 'pass' as const }, { id: 'gone', action: 'shortlist' as const }]
    expect(currentCard(items, moves)?.id).toBe('b')
    expect(seenCount(items, moves)).toBe(1)
  })

  it('undo brings back the last card only', () => {
    const moves = addMove(addMove([], 'a', 'pass'), 'b', 'shortlist')
    const back = undoMove(moves)
    expect(back.undone).toEqual({ id: 'b', action: 'shortlist' })
    expect(currentCard(items, back.moves)?.id).toBe('b')
    expect(undoMove([]).undone).toBeNull()
  })

  it('never records one person twice', () => {
    expect(addMove(addMove([], 'a', 'pass'), 'a', 'shortlist')).toEqual([{ id: 'a', action: 'shortlist' }])
  })

  it('tilt never goes past six degrees', () => {
    expect(tiltFor(5000, 300)).toBe(MAX_TILT)
    expect(tiltFor(-5000, 300)).toBe(-MAX_TILT)
    expect(tiltFor(0, 300)).toBe(0)
    expect(tiltFor(50, 0)).toBe(0)
  })

  it('a short drag does nothing', () => {
    expect(dragAction(SWIPE_AT - 1)).toBeNull()
    expect(dragAction(SWIPE_AT)).toBe('shortlist')
    expect(dragAction(-SWIPE_AT)).toBe('pass')
  })

  it('maps the four keys', () => {
    expect(keyAction('ArrowLeft')).toBe('pass')
    expect(keyAction('ArrowRight')).toBe('shortlist')
    expect(keyAction('Enter')).toBe('inspect')
    expect(keyAction('z')).toBe('undo')
    expect(keyAction('a')).toBeNull()
  })
})
