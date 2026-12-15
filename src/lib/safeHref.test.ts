import { describe, it, expect } from 'vitest'
import { safeHref } from './safeHref'

describe('safeHref', () => {
  it('keeps web links', () => {
    expect(safeHref('https://jobs.example.com/apply?id=1')).toBe('https://jobs.example.com/apply?id=1')
    expect(safeHref('http://example.com')).toBe('http://example.com/')
  })

  it('adds https to bare domains', () => {
    expect(safeHref('example.com/me')).toBe('https://example.com/me')
  })

  it('refuses script and data links', () => {
    expect(safeHref('javascript:alert(1)')).toBeUndefined()
    expect(safeHref('  JavaScript:alert(1)')).toBeUndefined()
    expect(safeHref('data:text/html,<script>alert(1)</script>')).toBeUndefined()
    expect(safeHref('vbscript:msgbox(1)')).toBeUndefined()
  })

  it('returns nothing for empty values', () => {
    expect(safeHref('')).toBeUndefined()
    expect(safeHref(null)).toBeUndefined()
    expect(safeHref(undefined)).toBeUndefined()
  })
})
