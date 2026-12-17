import type { CompanyStats } from './companyReferral'

export interface InitialData {
  companyStats?: CompanyStats
  jobsLoaded?: boolean
}

declare global {
  var __PRERENDER_DATA__: InitialData | undefined
}

export function initialData(): InitialData | undefined {
  return globalThis.__PRERENDER_DATA__
}
