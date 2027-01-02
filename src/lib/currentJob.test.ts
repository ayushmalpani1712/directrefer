import { describe, expect, it } from 'vitest'
import { currentJob, shareLinks } from '@/lib/currentJob'

describe('currentJob', () => {
  it('finds the job the person has now', () => {
    expect(currentJob([
      { title: 'Analyst', org: 'Old Co', period: 'February 2025 – August 2026' },
      { title: 'Senior Analyst', org: 'Acme', period: 'October 2026 – Present' },
    ])).toEqual({ company: 'Acme', title: 'Senior Analyst' })
    expect(currentJob([{ title: 'Dev', org: 'Acme', period: '2024 - current' }])?.company).toBe('Acme')
  })
  it('finds nothing for past jobs, missing details or an empty list', () => {
    expect(currentJob([{ title: 'Analyst', org: 'Old Co', period: '2020 – 2024' }])).toBeNull()
    expect(currentJob([{ title: '', org: 'Acme', period: 'Present' }])).toBeNull()
    expect(currentJob([{ title: 'Dev', org: ' ', period: 'Present' }])).toBeNull()
    expect(currentJob([{ title: 'Dev', org: 'Knowledge Base Ltd', period: '2019 – 2021' }])).toBeNull()
    expect(currentJob(undefined)).toBeNull()
  })
})

describe('shareLinks', () => {
  it('builds a profile link and share links for LinkedIn and WhatsApp', () => {
    const s = shareLinks('/professionals/asha-rao', 'Acme & Sons')
    expect(s.url).toBe('https://www.directrefer.in/professionals/asha-rao')
    expect(s.text).toContain('Acme & Sons')
    expect(s.linkedin).toBe('https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fwww.directrefer.in%2Fprofessionals%2Fasha-rao')
    expect(s.whatsapp.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(s.whatsapp.split('text=')[1])).toBe(`${s.text} ${s.url}`)
  })
  it('still reads well without a company', () => {
    expect(shareLinks('/professionals/x', '').text).toContain('my company')
  })
})

describe('latestJob', () => {
  it('takes the first job on the profile when it has a company and a title', async () => {
    const { latestJob } = await import('./currentJob')
    expect(latestJob([{ title: ' Analyst ', org: ' Harbor ' }, { title: 'Intern', org: 'Old' }])).toEqual({ company: 'Harbor', title: 'Analyst' })
  })

  it('gives nothing without a company or a title, or with no jobs', async () => {
    const { latestJob } = await import('./currentJob')
    expect(latestJob([{ title: 'Analyst', org: '' }])).toBeNull()
    expect(latestJob([])).toBeNull()
    expect(latestJob(null)).toBeNull()
  })
})
