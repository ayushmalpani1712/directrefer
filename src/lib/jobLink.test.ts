import { describe, it, expect } from 'vitest'
import { parseJobLink, jobLinkHost } from '@/lib/jobLink'

describe('parseJobLink', () => {
  it('accepts an empty value, because the link is optional', () => {
    expect(parseJobLink('')).toEqual({ url: null, error: null })
    expect(parseJobLink('   ')).toEqual({ url: null, error: null })
  })

  it('keeps a full https link', () => {
    expect(parseJobLink(' https://careers.example.com/jobs/123?ref=a ')).toEqual({ url: 'https://careers.example.com/jobs/123?ref=a', error: null })
  })

  it('adds https to a link typed without it', () => {
    expect(parseJobLink('careers.example.com/jobs/123')).toEqual({ url: 'https://careers.example.com/jobs/123', error: null })
    expect(parseJobLink('www.example.com/jobs')).toEqual({ url: 'https://www.example.com/jobs', error: null })
  })

  it('refuses anything that is not a web link', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,hi', 'ftp://example.com/job', 'mailto:hr@example.com', 'file:///c:/x']) {
      expect(parseJobLink(bad).url).toBeNull()
      expect(parseJobLink(bad).error).toBe('Enter a link that starts with https://')
    }
  })

  it('refuses text that is not a link', () => {
    for (const bad of ['software engineer', 'example', 'https://', 'https://localhost/job', 'https://exa mple.com/job']) {
      expect(parseJobLink(bad).url).toBeNull()
      expect(parseJobLink(bad).error).toBe('Enter the full link to the job posting')
    }
  })

  it('refuses a link with sign-in details in it', () => {
    expect(parseJobLink('https://user:pass@example.com/job').url).toBeNull()
  })

  it('refuses a link that is too long', () => {
    const long = 'https://example.com/' + 'a'.repeat(2000)
    expect(parseJobLink(long)).toEqual({ url: null, error: 'That link is too long' })
  })
})

describe('jobLinkHost', () => {
  it('shows the site a link goes to, without www', () => {
    expect(jobLinkHost('https://www.careers.example.com/jobs/1')).toBe('careers.example.com')
  })

  it('is empty for a value that is not a web link', () => {
    expect(jobLinkHost('javascript:alert(1)')).toBe('')
    expect(jobLinkHost('nonsense')).toBe('')
    expect(jobLinkHost(undefined)).toBe('')
  })
})

import { companyTokensFromJobLink, companyMatchesJobLink, looksLikeJobLink } from '@/lib/jobLink'

describe('finding the company in a job link', () => {
  it('reads the company from a careers site', () => {
    expect(companyTokensFromJobLink('https://careers.google.com/jobs/results/123')).toEqual(['google'])
    expect(companyTokensFromJobLink('https://www.amazon.jobs/en/jobs/2')).toEqual(['amazon'])
    expect(companyTokensFromJobLink('https://www.flipkartcareers.com/#!/job-view/x')).toEqual(['flipkartcareers'])
  })

  it('reads the company from hiring tools that put it in the address', () => {
    expect(companyTokensFromJobLink('https://boards.greenhouse.io/razorpay/jobs/1')).toEqual(['razorpay'])
    expect(companyTokensFromJobLink('https://jobs.lever.co/Zomato/abc')).toEqual(['zomato'])
    expect(companyTokensFromJobLink('https://nvidia.wd5.myworkdayjobs.com/en-US/site/job/1')).toEqual(['nvidia'])
  })

  it('finds no company in a job board link', () => {
    expect(companyTokensFromJobLink('https://www.linkedin.com/jobs/view/123')).toEqual([])
    expect(companyTokensFromJobLink('https://www.naukri.com/job-listings-x')).toEqual([])
    expect(companyTokensFromJobLink('not a link')).toEqual([])
  })

  it('matches a professional\'s company to the link', () => {
    expect(companyMatchesJobLink('Google', 'https://careers.google.com/jobs/1')).toBe(true)
    expect(companyMatchesJobLink('Google India', 'https://careers.google.com/jobs/1')).toBe(true)
    expect(companyMatchesJobLink('Flipkart', 'https://www.flipkartcareers.com/x')).toBe(true)
    expect(companyMatchesJobLink('Razorpay', 'https://boards.greenhouse.io/razorpay/jobs/1')).toBe(true)
  })

  it('does not match a different or very short company name', () => {
    expect(companyMatchesJobLink('Microsoft', 'https://careers.google.com/jobs/1')).toBe(false)
    expect(companyMatchesJobLink('Go', 'https://careers.google.com/jobs/1')).toBe(false)
    expect(companyMatchesJobLink('', 'https://careers.google.com/jobs/1')).toBe(false)
    expect(companyMatchesJobLink('Google', 'https://www.linkedin.com/jobs/view/1')).toBe(false)
  })
})

describe('looksLikeJobLink', () => {
  it('tells a pasted link from a search for a name', () => {
    expect(looksLikeJobLink('https://careers.google.com/jobs/1')).toBe(true)
    expect(looksLikeJobLink('careers.google.com/jobs/1')).toBe(true)
    expect(looksLikeJobLink('www.amazon.jobs')).toBe(true)
    expect(looksLikeJobLink('google')).toBe(false)
    expect(looksLikeJobLink('Asha Rao')).toBe(false)
    expect(looksLikeJobLink('node.js developer')).toBe(false)
    expect(looksLikeJobLink('')).toBe(false)
  })
})
