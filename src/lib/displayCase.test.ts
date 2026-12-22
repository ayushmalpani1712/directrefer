import { describe, it, expect } from 'vitest'
import { displayCase } from '@/lib/displayCase'

describe('displayCase', () => {
  it('turns ALL CAPS text into title case', () => {
    expect(displayCase('BULANDSHAHR, UTTAR PRADESH')).toBe('Bulandshahr, Uttar Pradesh')
    expect(displayCase('NEW DELHI')).toBe('New Delhi')
    expect(displayCase('PUNE')).toBe('Pune')
    expect(displayCase('FINANCE ANALYST')).toBe('Finance Analyst')
  })

  it('keeps small joining words lower case, except at the start', () => {
    expect(displayCase('DIPLOMA IN FINANCIAL ACCOUNTING')).toBe('Diploma in Financial Accounting')
    expect(displayCase('THE ART OF SELLING')).toBe('The Art of Selling')
  })

  it('keeps well known short forms in capitals', () => {
    expect(displayCase('SAP FICO ASSOCIATE')).toBe('SAP FICO Associate')
    expect(displayCase('MBA FINANCE')).toBe('MBA Finance')
    expect(displayCase('AWS CLOUD PRACTITIONER')).toBe('AWS Cloud Practitioner')
    expect(displayCase('SAP')).toBe('SAP')
    expect(displayCase('B.COM')).toBe('B.Com')
  })

  it('leaves text that is not all capitals exactly as written', () => {
    expect(displayCase('Bulandshahr, Uttar Pradesh')).toBe('Bulandshahr, Uttar Pradesh')
    expect(displayCase('iOS developer at HCLTech')).toBe('iOS developer at HCLTech')
    expect(displayCase('pune')).toBe('pune')
    expect(displayCase('')).toBe('')
    expect(displayCase('2026')).toBe('2026')
  })
})
