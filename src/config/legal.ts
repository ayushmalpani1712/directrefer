export interface GrievanceOfficer {
  name: string
  email: string
  responseTime: string
}

export interface LegalDetails {
  entityName: string | null
  registeredAddress: string | null
  grievanceOfficer: GrievanceOfficer | null
  courtCity: string | null
}

export const SUPPORT_EMAIL = 'support@directrefer.in'

export const LEGAL: LegalDetails = {
  entityName: null,
  registeredAddress: null,
  grievanceOfficer: null,
  courtCity: null,
}

export const LEGAL_UPDATED = '2026-12-18'

export function operatorLine(legal: LegalDetails = LEGAL): string {
  if (!legal.entityName) return 'DirectRefer, founded by Ayush Malpani, India'
  return `DirectRefer is operated by ${legal.entityName}${legal.registeredAddress ? `, ${legal.registeredAddress}` : ', India'}`
}

export function courtsLine(legal: LegalDetails = LEGAL): string {
  return legal.courtCity ? `the courts at ${legal.courtCity}, India` : 'the courts of competent jurisdiction in India'
}

export function longDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
}
