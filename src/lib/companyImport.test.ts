import { describe, expect, it } from 'vitest'
import { importChoices, type CompanyFound } from '@/lib/companyImport'

const found: CompanyFound = { website: 'northwind.com', name: 'Northwind Labs', description: 'Payment tools for small shops.', size: '51-200', headquarters: 'Pune', from_saved: true, read_website: true }
const empty = { name: '', description: '', size: '', website: '' }

describe('importChoices', () => {
  it('ticks what fills an empty field', () => {
    const out = importChoices(found, { ...empty, website: 'www.northwind.com' })
    expect(out.map((c) => [c.key, c.checked])).toEqual([['name', true], ['description', true], ['size', true]])
  })

  it('never ticks a value that would replace something the recruiter typed', () => {
    const out = importChoices(found, { name: 'Northwind', description: 'Our own words.', size: '11-50', website: 'northwind.com' })
    expect(out.every((c) => c.checked === false)).toBe(true)
    expect(out.find((c) => c.key === 'name')?.current).toBe('Northwind')
  })

  it('leaves out values that are already the same', () => {
    expect(importChoices(found, { name: 'northwind labs', description: found.description, size: '51-200', website: 'https://northwind.com/' })).toEqual([])
  })

  it('drops a size the form does not offer and offers a cleaned website', () => {
    const out = importChoices({ ...found, size: '501-1000' }, { ...empty })
    expect(out.map((c) => c.key)).toEqual(['name', 'description', 'website'])
  })
})
