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

export interface HiddenModules {
  jobBoard: boolean
  talentSearch: boolean
  analyticsPages: boolean
  adminExtras: boolean
  npsSurvey: boolean
  incentives: boolean
  trustHistory: boolean
  activityFeed: boolean
  jobAlerts: boolean
}

export const HIDDEN: Readonly<HiddenModules> = Object.freeze({
  jobBoard: false,
  talentSearch: false,
  analyticsPages: true,
  adminExtras: true,
  npsSurvey: true,
  incentives: true,
  trustHistory: true,
  activityFeed: true,
  jobAlerts: true,
})

const HIDDEN_PATHS: { module: keyof HiddenModules; paths: string[]; everyRole?: boolean }[] = [
  { module: 'activityFeed', everyRole: true, paths: ['/activity', '/app/activity', '/recruiter/activity'] },
  { module: 'jobAlerts', paths: ['/app/job-alerts'] },
  { module: 'jobBoard', paths: ['/app/browse-jobs', '/app/applications', '/app/screening', '/app/screening-results', '/app/job-alerts', '/app/bookmarks', '/bookmarks', '/jobs'] },
  { module: 'talentSearch', paths: ['/app/talent'] },
  { module: 'analyticsPages', paths: ['/analytics', '/app/analytics'] },
  { module: 'adminExtras', paths: ['/admin/incentives', '/admin/screening', '/admin/scoring', '/admin/acquisition', '/admin/analytics'] },
]

export function isHiddenPath(pathname: string, role: string | null | undefined): boolean {
  return HIDDEN_PATHS.some(({ module, paths, everyRole }) => HIDDEN[module] && (everyRole || role !== 'recruiter') && paths.some((p) => pathname === p || pathname.startsWith(p + '/')))
}
