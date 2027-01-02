import { describe, it, expect } from 'vitest'
import { bottomNavFor, groupItems, isNavActive, moreNavFor, sideNavFor } from './nav'

const counts = { pendingRequests: 0, unreadMessages: 0 }
const roles = ['individual', 'recruiter', 'admin'] as const

describe('phone bottom navigation', () => {
  it('gives every personal account the same four tabs, next to More', () => {
    expect(bottomNavFor('individual', counts).map((i) => i.short ?? i.label)).toEqual(['Home', 'Find', 'Requests', 'Messages'])
  })

  it('shows unread chats on Messages', () => {
    const messages = bottomNavFor('individual', { ...counts, unreadMessages: 2 }).find((i) => i.href === '/app/messages')
    expect(messages?.badge).toBe(2)
  })

  it('leaves room for the More button', () => {
    for (const role of roles) expect(bottomNavFor(role, counts)).toHaveLength(4)
  })

  it('reaches every side menu page from the tabs or More, with no repeats', () => {
    for (const role of roles) {
      const nav = sideNavFor(role, counts)
      const all = [...nav.top, ...nav.groups.flatMap(groupItems), ...nav.foot].map((i) => i.href).sort()
      const phone = [...bottomNavFor(role, counts), ...moreNavFor(role, counts).flatMap((g) => g.items)].map((i) => i.href).sort()
      expect(phone).toEqual(all)
    }
  })
})

describe('side menu', () => {
  it('groups the personal pages by getting and giving a referral', () => {
    const nav = sideNavFor('individual', counts, { candidates: true })
    expect(nav.groups.map((g) => g.label)).toEqual(['Get a referral', 'Give a referral'])
    expect(nav.groups[1].items.map((i) => i.label)).toEqual(['Requests to me', 'Candidates', 'Top referrers'])
  })

  it('counts requests waiting for the person on Requests to me', () => {
    const nav = sideNavFor('individual', { ...counts, receivedWaiting: 3 })
    expect(nav.groups[1].items[0].badge).toBe(3)
  })

  it('shows a person who is not referring one short list', () => {
    const nav = sideNavFor('individual', counts)
    expect(nav.groups[0].items.map((i) => i.label)).toEqual(['Find professionals', 'My requests'])
    expect(nav.groups[1].items.map((i) => i.label)).toEqual(['Start referring'])
    expect(nav.groups[0].more?.map((i) => i.label)).toEqual(['Companies', 'Jobs', 'Job applications', 'Saved', 'Top referrers'])
  })

  it('invites people who cannot view candidates to start referring', () => {
    const talent = sideNavFor('individual', counts).groups[1].items.find((i) => i.href === '/app/talent')
    expect(talent?.label).toBe('Start referring')
  })

  it('never lists a page that is switched off', () => {
    const nav = sideNavFor('individual', counts)
    expect(nav.groups.flatMap(groupItems).map((i) => i.href)).not.toContain('/app/job-alerts')
  })

  it('never gives a recruiter or admin the individual Candidates page', () => {
    for (const role of ['recruiter', 'admin'] as const) {
      const hrefs = sideNavFor(role, counts, { candidates: true }).groups.flatMap(groupItems).map((i) => i.href)
      expect(hrefs).not.toContain('/app/talent')
    }
  })

  it('marks one item at most as the current page', () => {
    const nav = sideNavFor('individual', counts, { candidates: true })
    const items = [...nav.top, ...nav.groups.flatMap(groupItems), ...nav.foot]
    for (const item of items) expect(items.filter((i) => isNavActive(i, item.href))).toHaveLength(1)
  })
})
