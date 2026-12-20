import { describe, expect, it } from 'vitest'
import { change, coversWholePeriod, trackedFor, formatDuration, pageName, share, summary } from '@/lib/admin/siteStats'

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

describe('coversWholePeriod', () => {
  it('is false when tracking started inside the period', () => {
    expect(coversWholePeriod('2026-12-20T10:00:00Z', '2026-12-13T10:00:00Z')).toBe(false)
  })
  it('is true when tracking started before the period', () => {
    expect(coversWholePeriod('2026-12-01T10:00:00Z', '2026-12-13T10:00:00Z')).toBe(true)
  })
})

describe('change', () => {
  it('describes a rise', () => {
    expect(change(30, 20)).toBe('up 50% on the period before')
  })
  it('describes a fall', () => {
    expect(change(10, 20)).toBe('down 50% on the period before')
  })
})

describe('summary', () => {
  it('writes the period in one plain sentence', () => {
    expect(summary({ visits: 3, signed_in: 0, saw_login: 2, page_views: 6, one_page: 1, median_seconds: 0 }, 'the last 7 days'))
      .toBe('In the last 7 days the site had 3 visits, and none of them signed in. People opened 2.0 pages per visit on average.')
  })
})

describe('trackedFor', () => {
  const now = new Date('2026-12-20T12:00:00Z').getTime()
  it('speaks in hours on the first day', () => {
    expect(trackedFor('2026-12-20T09:30:00Z', now)).toBe('2 hours')
  })
  it('speaks in days after that', () => {
    expect(trackedFor('2026-12-17T09:30:00Z', now)).toBe('3 days')
  })
})
