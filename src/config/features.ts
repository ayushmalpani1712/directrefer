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
  { module: 'activityFeed', everyRole: true, paths: ['/activity', '/job-seeker/activity', '/professional/activity', '/recruiter/activity'] },
  { module: 'jobAlerts', paths: ['/job-seeker/job-alerts'] },
  { module: 'jobBoard', paths: ['/job-seeker/browse-jobs', '/job-seeker/applications', '/job-seeker/screening', '/job-seeker/screening-results', '/job-seeker/job-alerts', '/job-seeker/bookmarks', '/bookmarks', '/professional/browse-jobs', '/jobs'] },
  { module: 'talentSearch', paths: ['/professional/talent'] },
  { module: 'analyticsPages', paths: ['/analytics', '/job-seeker/analytics', '/professional/analytics'] },
  { module: 'adminExtras', paths: ['/admin/incentives', '/admin/screening', '/admin/scoring', '/admin/acquisition', '/admin/analytics'] },
]

export function isHiddenPath(pathname: string, role: string | null | undefined): boolean {
  return HIDDEN_PATHS.some(({ module, paths, everyRole }) => HIDDEN[module] && (everyRole || role !== 'recruiter') && paths.some((p) => pathname === p || pathname.startsWith(p + '/')))
}
