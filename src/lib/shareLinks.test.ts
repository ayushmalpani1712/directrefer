import { describe, expect, it } from 'vitest'
import { readShareCode, shareTargets, shareUrl } from '@/lib/shareLinks'

describe('shareUrl', () => {
  it('adds the personal code to the page address', () => {
    expect(shareUrl('https://www.directrefer.in', '/jobs/abc', '0123456789')).toBe('https://www.directrefer.in/jobs/abc?s=0123456789')
  })
  it('gives the plain address when there is no code', () => {
    expect(shareUrl('https://www.directrefer.in', '/jobs/abc', null)).toBe('https://www.directrefer.in/jobs/abc')
  })
})

describe('readShareCode', () => {
  it('reads a valid code', () => {
    expect(readShareCode('?utm_source=x&s=0a1b2c3d4e')).toBe('0a1b2c3d4e')
  })
  it('ignores anything that is not a code', () => {
    expect(readShareCode('?s=<script>')).toBeNull()
    expect(readShareCode('?s=123')).toBeNull()
    expect(readShareCode('')).toBeNull()
  })
})

describe('shareTargets', () => {
  const t = shareTargets('https://www.directrefer.in/jobs/abc?s=0123456789', 'Backend Engineer on DirectRefer')
  it('builds a WhatsApp link with the text and the address', () => {
    expect(t.whatsapp).toBe('https://api.whatsapp.com/send?text=Backend%20Engineer%20on%20DirectRefer%20https%3A%2F%2Fwww.directrefer.in%2Fjobs%2Fabc%3Fs%3D0123456789')
  })
  it('builds LinkedIn, X and email links', () => {
    expect(t.linkedin).toContain('linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fwww.directrefer.in')
    expect(t.x).toContain('twitter.com/intent/tweet?text=Backend%20Engineer')
    expect(t.email.startsWith('mailto:?subject=Backend%20Engineer')).toBe(true)
  })
})
