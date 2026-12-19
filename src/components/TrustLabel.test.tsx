import { describe, it, expect } from 'vitest'
import { deriveBadge, badgeText, BADGE_CONFIG } from '@/components/TrustLabel'

const none = { vouchCount: 0, provenCount: 0, linkedin: '', workEmailVerified: false, profileReviewed: false }

describe('deriveBadge', () => {
  it('puts a verified work email above everything else', () => {
    expect(deriveBadge({ ...none, workEmailVerified: true, profileReviewed: true, provenCount: 3 })).toBe('verified-employer')
  })

  it('puts a reviewed profile above vouches and typed links, and below a work email', () => {
    expect(deriveBadge({ ...none, profileReviewed: true, provenCount: 2, vouchCount: 4, linkedin: 'x' })).toBe('profile-reviewed')
  })

  it('keeps the older levels in their order', () => {
    expect(deriveBadge({ ...none, provenCount: 1, vouchCount: 2 })).toBe('proven')
    expect(deriveBadge({ ...none, vouchCount: 2, linkedin: 'x' })).toBe('endorsed')
    expect(deriveBadge({ ...none, linkedin: 'https://linkedin.com/in/x' })).toBe('linked')
    expect(deriveBadge(none)).toBe('self-declared')
  })
})

describe('badge wording', () => {
  it('names exactly what was checked', () => {
    expect(BADGE_CONFIG['verified-employer'].label).toBe('Work email verified')
    expect(BADGE_CONFIG['profile-reviewed'].label).toBe('Profile reviewed')
    expect(BADGE_CONFIG.linked.label).toBe('LinkedIn added')
    expect(BADGE_CONFIG['profile-reviewed'].hint).toContain('does not confirm their current employer')
    expect(BADGE_CONFIG.linked.hint).toContain('Nobody has checked it')
  })

  it('adds the month it was checked when known', () => {
    expect(badgeText('verified-employer', { checkedAt: '2026-12-03T00:00:00Z' })).toBe('Work email verified · Dec 2026')
    expect(badgeText('verified-employer', {})).toBe('Work email verified')
    expect(badgeText('profile-reviewed', { checkedAt: '2026-11-03T00:00:00Z' })).toBe('Profile reviewed · Nov 2026')
    expect(badgeText('endorsed', { vouchCount: 3 })).toBe('Endorsed (3)')
    expect(badgeText('proven', { provenCount: 2 })).toBe('Proven (2)')
    expect(badgeText('self-declared', {})).toBe('Self-declared')
  })
})
