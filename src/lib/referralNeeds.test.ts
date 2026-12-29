import { describe, expect, it } from 'vitest'
import { cleanReferralNeeds, hasJobPointer, missingNeeds, needMet, parseJobDescription, JOB_DESCRIPTION_MAX_LENGTH } from '@/lib/referralNeeds'

describe('referral needs', () => {
  it('keeps only known needs, in a fixed order', () => {
    expect(cleanReferralNeeds(['linkedin', 'bogus', 'job_id'])).toEqual(['job_id', 'linkedin'])
    expect(cleanReferralNeeds(null)).toEqual([])
    expect(cleanReferralNeeds('job_id')).toEqual([])
  })

  it('says which asked-for items are still missing', () => {
    expect(missingNeeds(['job_link', 'job_id', 'notice_period'], { jobLink: 'https://x.com/j', jobRef: ' ', noticePeriod: '30 days' })).toEqual(['job_id'])
    expect(missingNeeds([], {})).toEqual([])
  })

  it('treats blank text as not given', () => {
    expect(needMet('job_description', { jobDescription: '   ' })).toBe(false)
    expect(needMet('linkedin', { linkedin: 'linkedin.com/in/a' })).toBe(true)
  })

  it('accepts a job link or a job ID as pointing at a real opening', () => {
    expect(hasJobPointer({ jobLink: 'https://x.com/j' })).toBe(true)
    expect(hasJobPointer({ jobRef: 'REQ-1' })).toBe(true)
    expect(hasJobPointer({ jobDescription: 'text only' })).toBe(false)
  })

  it('trims a job description and refuses one that is too long', () => {
    expect(parseJobDescription('  hello\r\nworld  ')).toEqual({ text: 'hello\nworld' })
    expect(parseJobDescription('')).toEqual({ text: null })
    expect(parseJobDescription('a'.repeat(JOB_DESCRIPTION_MAX_LENGTH + 1)).error).toBeTruthy()
  })
})
