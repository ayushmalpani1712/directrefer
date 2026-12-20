import { describe, expect, it } from 'vitest'
import { formatDuration, pageName, share } from '@/lib/admin/siteStats'

describe('formatDuration', () => {
  it('shows seconds under a minute', () => {
    expect(formatDuration(42)).toBe('42 sec')
  })
  it('shows minutes and seconds', () => {
    expect(formatDuration(135)).toBe('2 min 15 sec')
  })
  it('shows a dash when there is nothing to show', () => {
    expect(formatDuration(0)).toBe('-')
  })
})

describe('share', () => {
  it('gives a whole percent', () => {
    expect(share(1, 3)).toBe('33%')
  })
  it('gives a dash when the total is zero', () => {
    expect(share(0, 0)).toBe('-')
  })
})

describe('pageName', () => {
  it('names the home page', () => {
    expect(pageName('/')).toBe('Home page')
  })
  it('keeps other paths as they are', () => {
    expect(pageName('/professionals/:id')).toBe('/professionals/:id')
  })
})
