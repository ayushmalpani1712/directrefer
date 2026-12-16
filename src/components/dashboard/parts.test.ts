import { describe, it, expect } from 'vitest'
import { greeting } from '@/components/dashboard/parts'

const at = (h: number) => new Date(2026, 11, 16, h, 0, 0)

describe('greeting', () => {
  it('uses Title Case for every time of day', () => {
    expect(greeting(at(9))).toBe('Good Morning')
    expect(greeting(at(14))).toBe('Good Afternoon')
    expect(greeting(at(20))).toBe('Good Evening')
    expect(greeting(at(2))).toBe('Good Evening')
  })
})
