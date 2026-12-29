import { describe, expect, it } from 'vitest'
import { companyLogo } from '@/lib/companyLogo'

describe('companyLogo', () => {
  it('finds a logo from the way people really type a company name', () => {
    expect(companyLogo('OneCard, FPL Technologies Pvt. Ltd.')).toBe('/company-logos/onecard.png')
    expect(companyLogo('Google India')).toBe('/company-logos/google.png')
    expect(companyLogo('Tech Mahindra Ltd')).toBe('/company-logos/techmahindra.png')
  })

  it('does not guess from part of another word', () => {
    expect(companyLogo('Metallurgy Works')).toBeNull()
    expect(companyLogo('Pineapple Studio')).toBeNull()
    expect(companyLogo('Excel Tutors')).toBeNull()
  })

  it('returns nothing for an unknown or empty company', () => {
    expect(companyLogo('Anant Tattva Private Limited')).toBeNull()
    expect(companyLogo('')).toBeNull()
    expect(companyLogo(null)).toBeNull()
  })

  it('only points at files that exist', () => {
    const files = Object.keys(import.meta.glob('/public/company-logos/*'))
    for (const name of ['Accenture', 'Adobe', 'Airbnb', 'Amazon', 'Apple', 'Atlassian', 'Capgemini', 'Cognizant', 'Deloitte', 'EXL', 'Flipkart', 'Google', 'Hitachi', 'Infosys', 'Meta', 'Microsoft', 'Netflix', 'OneCard', 'Oracle', 'Salesforce', 'Shopify', 'Stripe', 'Tech Mahindra', 'Uber', 'Wipro']) {
      const path = companyLogo(name)
      expect(path, name).not.toBeNull()
      expect(files, name).toContain(`/public${path}`)
    }
  })
})
