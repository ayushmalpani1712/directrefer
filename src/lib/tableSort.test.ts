import { describe, it, expect } from 'vitest'
import { nextSort } from './tableSort'

describe('nextSort', () => {
  it('sorts by a new column ascending', () => {
    expect(nextSort({ key: 'name', dir: 'asc' }, 'company')).toEqual({ key: 'company', dir: 'asc' })
  })

  it('flips direction when the same column is clicked again', () => {
    expect(nextSort({ key: 'company', dir: 'asc' }, 'company')).toEqual({ key: 'company', dir: 'desc' })
    expect(nextSort({ key: 'company', dir: 'desc' }, 'company')).toEqual({ key: 'company', dir: 'asc' })
  })
})
