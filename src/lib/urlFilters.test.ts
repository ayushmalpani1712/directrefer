import { describe, it, expect } from 'vitest'
import { parseFilters, writeFilters } from './urlFilters'

const defaults = { q: '', company: 'all', open: false, skills: [] as string[] }

describe('parseFilters', () => {
  it('reads strings, booleans and lists, falling back to defaults', () => {
    const p = new URLSearchParams('q=react&open=1&skills=go,rust')
    expect(parseFilters(p, defaults)).toEqual({ q: 'react', company: 'all', open: true, skills: ['go', 'rust'] })
  })

  it('ignores unknown keys and empty list items', () => {
    const p = new URLSearchParams('x=1&skills=,go,')
    expect(parseFilters(p, defaults)).toEqual({ ...defaults, skills: ['go'] })
  })
})

describe('writeFilters', () => {
  it('writes only values that differ from defaults and keeps unrelated params', () => {
    const base = new URLSearchParams('tab=2&q=old')
    const out = writeFilters(base, { q: 'design', company: 'all', open: true, skills: ['a', 'b'] }, defaults)
    expect(out.toString()).toBe('tab=2&q=design&open=1&skills=a&skills=b')
  })

  it('removes keys reset to their default', () => {
    const base = new URLSearchParams('q=x&open=1&skills=a')
    expect(writeFilters(base, defaults, defaults).toString()).toBe('')
  })

  it('keeps list values that contain a comma, like "City, State"', () => {
    const state = { ...defaults, skills: ['Bengaluru, Karnataka', 'Pune, Maharashtra'] }
    expect(parseFilters(writeFilters(new URLSearchParams(), state, defaults), defaults)).toEqual(state)
    expect(parseFilters(new URLSearchParams('skills=Bengaluru%2C+Karnataka'), defaults).skills).toEqual(['Bengaluru, Karnataka'])
  })

  it('round-trips', () => {
    const state = { q: 'ml engineer', company: 'Acme', open: true, skills: ['py'] }
    expect(parseFilters(writeFilters(new URLSearchParams(), state, defaults), defaults)).toEqual(state)
  })
})
