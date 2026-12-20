import { describe, expect, it } from 'vitest'
import { isListed, listedOnly } from '@/lib/listing'

describe('listing', () => {
  it('trusts the flag from the database when it is there', () => {
    expect(isListed({ company: '', designation: 'Engineer', listed: true })).toBe(true)
    expect(isListed({ company: 'Acme', designation: 'Engineer', listed: false })).toBe(false)
  })
  it('needs both company and job title when there is no flag', () => {
    expect(isListed({ company: 'Acme', designation: 'Engineer' })).toBe(true)
    expect(isListed({ company: 'Acme', designation: '  ' })).toBe(false)
    expect(isListed({ company: null, designation: 'Engineer' })).toBe(false)
  })
  it('drops only people marked as not listed', () => {
    expect(listedOnly([{ id: 1, listed: true }, { id: 2, listed: false }, { id: 3 }]).map((p) => p.id)).toEqual([1, 3])
  })
})
