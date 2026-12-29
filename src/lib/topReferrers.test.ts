import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

import { boardName, parseBoard } from './topReferrers'

describe('parseBoard', () => {
  it('treats a missing answer as a closed board', () => {
    expect(parseBoard(null)).toMatchObject({ available: false, open: false, rows: [] })
  })

  it('reads an open board and ignores broken rows', () => {
    const board = parseBoard({ open: true, needed: 5, qualified: 6, rows: [{ name: 'Priya S.', company: 'Northwind', work_email_checked: true, confirmed: 7, reply_hours: 48, is_me: false }, null, 'x'] })
    expect(board).toMatchObject({ available: true, open: true, qualified: 6 })
    expect(board.rows).toEqual([{ name: 'Priya S.', slug: null, company: 'Northwind', work_email_checked: true, confirmed: 7, reply_hours: 48, is_me: false }])
  })

  it('keeps the board closed below the threshold', () => {
    expect(parseBoard({ open: false, needed: 5, qualified: 1, rows: [] })).toMatchObject({ available: true, open: false, qualified: 1 })
  })
})

describe('boardName', () => {
  it('shows a first name and one initial only', () => {
    expect(boardName('Aarav Kumar Singh')).toBe('Aarav K.')
    expect(boardName('Aarav')).toBe('Aarav')
    expect(boardName('  ')).toBe('You')
  })
})
