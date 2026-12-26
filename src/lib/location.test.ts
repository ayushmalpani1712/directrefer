import { describe, expect, it } from 'vitest'
import { cleanLocationParts, formatLocation } from './location'

describe('formatLocation', () => {
  it('removes a country repeated inside the city', () => {
    expect(formatLocation('Pune India', 'India')).toBe('Pune, India')
  })
  it('removes exact repeats whatever the letter case', () => {
    expect(formatLocation('Noida', 'india', 'India')).toBe('Noida, india')
    expect(formatLocation('Pune, India', 'India')).toBe('Pune, India')
  })
  it('leaves normal places alone', () => {
    expect(formatLocation('Champawat', 'Uttarakhand')).toBe('Champawat, Uttarakhand')
    expect(formatLocation('New Delhi', 'Delhi')).toBe('New Delhi, Delhi')
  })
  it('skips empty parts', () => {
    expect(formatLocation(null, ' ', undefined)).toBe('')
    expect(formatLocation('', 'Kerala')).toBe('Kerala')
    expect(cleanLocationParts('Pune India', 'India')).toEqual(['Pune', 'India'])
  })
})
