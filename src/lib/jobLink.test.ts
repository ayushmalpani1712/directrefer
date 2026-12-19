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
