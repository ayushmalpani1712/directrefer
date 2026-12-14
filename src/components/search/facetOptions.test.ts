import { describe, it, expect } from 'vitest'
import { facetOptions } from './FacetPicker'

describe('facetOptions', () => {
  it('counts values, trims, drops blanks and sorts by count then name', () => {
    expect(facetOptions(['Acme', ' Beta', 'Acme', '', null, undefined, 'Beta', 'Ziff'])).toEqual([
      { value: 'Acme', count: 2 },
      { value: 'Beta', count: 2 },
      { value: 'Ziff', count: 1 },
    ])
  })
})
