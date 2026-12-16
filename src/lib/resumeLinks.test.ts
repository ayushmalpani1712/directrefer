import { describe, it, expect } from 'vitest'
import { extractResumeLinks } from '@/lib/resumeLinks'
import { detectAndParse } from '@/lib/profileParser'

describe('extractResumeLinks', () => {
  it('reads LinkedIn, GitHub and a personal site from a contact line', () => {
    expect(
      extractResumeLinks('Kavya Menon\nkavya@example.com | linkedin.com/in/kavya-menon | github.com/kavyam | https://kavya.dev'),
    ).toEqual({
      linkedin: 'https://www.linkedin.com/in/kavya-menon',
      github: 'https://github.com/kavyam',
      website: 'https://kavya.dev',
    })
  })

  it('rejoins a LinkedIn link that wrapped in a LinkedIn PDF, and uses its labels', () => {
    const text = 'Contact\npriya@example.com\nwww.linkedin.com/in/priya-\nsharma-ra (LinkedIn)\npriya.blog (Blog)\nkotak.com (Company)\nTop Skills'
    expect(extractResumeLinks(text)).toEqual({
      linkedin: 'https://www.linkedin.com/in/priya-sharma-ra',
      website: 'https://priya.blog',
    })
  })

  it('takes the GitHub profile from a repository link', () => {
    expect(extractResumeLinks('Projects\nLedger: https://github.com/asha-rao/ledger-app')).toEqual({ github: 'https://github.com/asha-rao' })
  })

  it('ignores email domains, certificate and course sites, and company pages', () => {
    expect(
      extractResumeLinks(
        'asha@gmail.com\nhttps://www.credly.com/badges/abc\nhttps://coursera.org/verify/XYZ\nlinkedin.com/company/acme\nhttps://github.com/features',
      ),
    ).toEqual({})
  })

  it('is part of a parsed profile', () => {
    const p = detectAndParse('Kavya Menon\nFrontend Developer\nlinkedin.com/in/kavya-menon | github.com/kavyam\nSkills\nReact, TypeScript')
    expect(p.links?.value).toEqual({ linkedin: 'https://www.linkedin.com/in/kavya-menon', github: 'https://github.com/kavyam' })
  })
})
