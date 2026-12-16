import { describe, it, expect } from 'vitest'
import { linkedInProfileUrl } from '@/lib/linkedinUrl'

describe('linkedInProfileUrl', () => {
  it('reads a pasted profile link in its common forms', () => {
    expect(linkedInProfileUrl('https://www.linkedin.com/in/priya-sharma-ra/')).toBe('https://www.linkedin.com/in/priya-sharma-ra')
    expect(linkedInProfileUrl('  linkedin.com/in/priya-sharma-ra?utm_source=share  ')).toBe('https://www.linkedin.com/in/priya-sharma-ra')
    expect(linkedInProfileUrl('http://in.linkedin.com/in/Priya-Sharma')).toBe('https://www.linkedin.com/in/Priya-Sharma')
    expect(linkedInProfileUrl('My profile: https://www.linkedin.com/in/priya')).toBe('https://www.linkedin.com/in/priya')
  })

  it('ignores resume text that only mentions a link, and other links', () => {
    const resume = `Priya Sharma\nwww.linkedin.com/in/priya (LinkedIn)\nExperience\n${'Analyst at Kotak. '.repeat(10)}`
    expect(linkedInProfileUrl(resume)).toBeNull()
    expect(linkedInProfileUrl('https://www.linkedin.com/company/acme')).toBeNull()
    expect(linkedInProfileUrl('https://example.com/in/priya')).toBeNull()
    expect(linkedInProfileUrl('')).toBeNull()
  })
})
