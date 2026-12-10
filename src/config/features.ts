export interface FeatureFlags {
  aiParsing: boolean
  videoScreening: boolean
  aiScreeningScore: boolean
  advancedAnalytics: boolean
  priorityListing: boolean
}

const FLAGS: FeatureFlags = {
  aiParsing: false,
  videoScreening: false,
  aiScreeningScore: false,
  advancedAnalytics: false,
  priorityListing: false,
}

export function isFeatureEnabled<K extends keyof FeatureFlags>(flag: K): boolean {
  return FLAGS[flag] === true
}

export const FEATURES: Readonly<FeatureFlags> = Object.freeze({ ...FLAGS })
