import { describe, expect, it } from 'vitest'
import { activeSeconds, clickLabel, deviceFor, isRageClick, normalizePath, shouldTrack, visitSource } from '@/lib/tracker'

describe('normalizePath', () => {
  it('replaces ids so one page counts as one page', () => {
    expect(normalizePath('/professionals/3f2b8c1e-9a4d-4e2b-8f6a-1c2d3e4f5a6b')).toBe('/professionals/:id')
  })
  it('drops the query string and hash', () => {
    expect(normalizePath('/login?email=someone@example.com#top')).toBe('/login')
  })
  it('keeps long paths short', () => {
    expect(normalizePath('/' + 'a'.repeat(300)).length).toBe(120)
  })
})

describe('deviceFor', () => {
  it('sorts widths into phone, tablet and desktop', () => {
    expect(deviceFor(390)).toBe('phone')
    expect(deviceFor(800)).toBe('tablet')
    expect(deviceFor(1440)).toBe('desktop')
  })
})

describe('isRageClick', () => {
  it('is true for three quick clicks on the same spot', () => {
    expect(isRageClick([{ t: 0, x: 100, y: 100 }, { t: 200, x: 104, y: 98 }, { t: 450, x: 101, y: 103 }])).toBe(true)
  })
  it('is false for slow clicks', () => {
    expect(isRageClick([{ t: 0, x: 100, y: 100 }, { t: 900, x: 100, y: 100 }, { t: 1800, x: 100, y: 100 }])).toBe(false)
  })
  it('is false for clicks in different places', () => {
    expect(isRageClick([{ t: 0, x: 100, y: 100 }, { t: 100, x: 300, y: 100 }, { t: 200, x: 500, y: 100 }])).toBe(false)
  })
  it('is false for fewer than three clicks', () => {
    expect(isRageClick([{ t: 0, x: 1, y: 1 }, { t: 50, x: 1, y: 1 }])).toBe(false)
  })
})

describe('clickLabel', () => {
  it('names a button by its text', () => {
    const b = document.createElement('button')
    b.innerHTML = '<span>Send request</span>'
    expect(clickLabel(b.firstElementChild!)).toBe('btn: Send request')
  })
  it('records no text from a button built from several pieces, such as a card for a person', () => {
    const b = document.createElement('button')
    b.setAttribute('aria-label', 'Ask Priya Sharma')
    b.innerHTML = '<span>PS</span><span>Priya Sharma</span><span>New</span>'
    expect(clickLabel(b)).toBe('button')
  })
  it('names a link by where it goes, not by its text', () => {
    const a = document.createElement('a')
    a.setAttribute('href', '/professionals/3f2b8c1e-9a4d-4e2b-8f6a-1c2d3e4f5a6b?x=1')
    a.textContent = 'Priya Sharma'
    expect(clickLabel(a)).toBe('link: /professionals/:id')
  })
  it('never records text from plain content', () => {
    const p = document.createElement('p')
    p.textContent = 'someone@example.com'
    expect(clickLabel(p)).toBe('p')
  })
})

describe('shouldTrack', () => {
  it('skips automated browsers, local development and admin pages', () => {
    expect(shouldTrack({ webdriver: true, dev: false, path: '/' })).toBe(false)
    expect(shouldTrack({ webdriver: false, dev: true, path: '/' })).toBe(false)
    expect(shouldTrack({ webdriver: false, dev: false, path: '/admin/users' })).toBe(false)
    expect(shouldTrack({ webdriver: false, dev: false, path: '/jobs' })).toBe(true)
  })
})

describe('visitSource', () => {
  it('ignores a referrer that is this site', () => {
    expect(visitSource({ utm: undefined, referrer: 'www.directrefer.in', ownHost: 'www.directrefer.in' })).toBeNull()
  })
  it('uses the campaign source first', () => {
    expect(visitSource({ utm: 'newsletter', referrer: 'google', ownHost: 'www.directrefer.in' })).toBe('newsletter')
  })
  it('says direct when there is no referrer', () => {
    expect(visitSource({ utm: undefined, referrer: null, ownHost: 'www.directrefer.in' })).toBe('direct')
  })
})

describe('activeSeconds', () => {
  it('counts time between actions that are close together', () => {
    expect(activeSeconds([0, 10_000, 25_000])).toBe(25)
  })
  it('does not count a long idle gap', () => {
    expect(activeSeconds([0, 10_000, 600_000, 605_000])).toBe(15)
  })
  it('is zero for a single action', () => {
    expect(activeSeconds([5_000])).toBe(0)
  })
})
