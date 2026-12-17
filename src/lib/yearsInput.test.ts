import { describe, it, expect } from 'vitest'
import { parseYearsInput } from './yearsInput'

describe('parseYearsInput', () => {
  it('treats an empty box as zero years', () => {
    expect(parseYearsInput('')).toBe(0)
    expect(parseYearsInput('  ')).toBe(0)
  })

  it('accepts whole years from 0 to 60', () => {
    expect(parseYearsInput('7')).toBe(7)
    expect(parseYearsInput(' 60 ')).toBe(60)
  })

  it('refuses anything else', () => {
    expect(parseYearsInput('61')).toBeNull()
    expect(parseYearsInput('-1')).toBeNull()
    expect(parseYearsInput('2.5')).toBeNull()
    expect(parseYearsInput('five')).toBeNull()
  })
})
