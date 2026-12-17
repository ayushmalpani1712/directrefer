import type { Guide, GuideBlock } from './types'
import { howToGetAReferral } from './how-to-get-a-referral'
import { referralRequestBestPractices } from './referral-request-best-practices'
import { employeeReferralVsJobBoards } from './employee-referral-vs-job-boards'
import { howToBeAGoodProfessional } from './how-to-be-a-good-professional'
import { techJobReferralGuide } from './tech-job-referral-guide'
import { referralRequestEmailTemplates } from './referral-request-email-templates'

export { GUIDE_AUTHOR } from './types'
export type { Guide, GuideBlock, GuideSection } from './types'

export const GUIDES: Guide[] = [
  howToGetAReferral,
  referralRequestBestPractices,
  employeeReferralVsJobBoards,
  howToBeAGoodProfessional,
  techJobReferralGuide,
  referralRequestEmailTemplates,
]

function blockText(block: GuideBlock): string {
  if (typeof block === 'string') return block
  if ('template' in block) return `${block.label} ${block.template}`
  return ('list' in block ? block.list : block.steps).join(' ')
}

export function guideWordCount(guide: Guide): number {
  const text = [...guide.intro, ...guide.sections.flatMap((s) => [s.heading, ...s.blocks.map(blockText)])].join(' ')
  return text.replace(/\]\([^)]*\)/g, ']').split(/\s+/).filter(Boolean).length
}

export function readMinutes(guide: Guide): number {
  return Math.max(1, Math.round(guideWordCount(guide) / 220))
}
