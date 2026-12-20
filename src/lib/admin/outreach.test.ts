import { describe, expect, it } from 'vitest'
import { CHANNELS, campaignLink, campaignSlug, outreachMessages, trackedAs } from '@/lib/admin/outreach'
import { campaignSource } from '@/lib/tracker'

const dm = CHANNELS[0]

describe('outreach links', () => {
  it('turns a campaign name into a short tag', () => {
    expect(campaignSlug('  Dec Founder DMs #1 ')).toBe('dec-founder-dms-1')
    expect(campaignSlug('!!!')).toBe('')
  })

  it('builds a tagged link to the home page', () => {
    expect(campaignLink('https://www.directrefer.in/', dm, 'Dec DMs')).toBe('https://www.directrefer.in/?utm_source=linkedin&utm_medium=dm&utm_campaign=dec-dms')
    expect(campaignLink('https://www.directrefer.in', dm, '')).toBe('https://www.directrefer.in/?utm_source=linkedin&utm_medium=dm')
  })

  it('names the source exactly as the visitor tracker will record it', () => {
    const link = new URL(campaignLink('https://www.directrefer.in', dm, 'Dec DMs'))
    const recorded = campaignSource(link.searchParams.get('utm_source') ?? undefined, link.searchParams.get('utm_campaign') ?? undefined)
    expect(trackedAs(dm, 'Dec DMs')).toBe(recorded)
    expect(recorded).toBe('linkedin/dec-dms')
  })

  it('puts the link in every message', () => {
    const link = campaignLink('https://www.directrefer.in', dm, 'x')
    for (const m of outreachMessages(link)) expect(m.body).toContain(link)
  })
})

describe('campaignSource', () => {
  it('cleans what arrives in the address bar', () => {
    expect(campaignSource('LinkedIn', 'Dec DMs')).toBe('linkedin/dec-dms')
    expect(campaignSource('linkedin')).toBe('linkedin')
    expect(campaignSource('', 'x')).toBeUndefined()
    expect(campaignSource('a<script>', 'b@c.com')).toBe('a-script/b-c.com')
    expect((campaignSource('s'.repeat(80), 'c'.repeat(80)) ?? '').length).toBeLessThanOrEqual(57)
  })
})
