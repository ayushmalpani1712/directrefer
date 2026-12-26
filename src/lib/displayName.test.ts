import { describe, expect, it } from 'vitest'
import { displayName, previewText } from './displayName'

describe('displayName', () => {
  it('tidies spaces and fixes names typed in one letter case', () => {
    expect(displayName('  rahul   sharma ')).toBe('Rahul Sharma')
    expect(displayName('PRIYA NAIR')).toBe('Priya Nair')
  })
  it('leaves normally typed names alone', () => {
    expect(displayName('Hiren Pawar')).toBe('Hiren Pawar')
    expect(displayName('E2E Test Student')).toBe('E2E Test Student')
    expect(displayName('McDonald deSouza')).toBe('McDonald deSouza')
  })
  it('falls back when empty', () => {
    expect(displayName('')).toBe('Member')
    expect(displayName(null, 'Someone')).toBe('Someone')
  })
  it('flattens a preview to one line', () => {
    expect(previewText('Hi\n\n  there')).toBe('Hi there')
  })
})
