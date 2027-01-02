import { describe, expect, it } from 'vitest'
import { hasDetail, mapPublicDetail, mapPublicPerson, searchPublicPeople, sortPublicPeople } from './publicPeople'

const row = (over: Record<string, unknown> = {}) => ({ user_id: 'u1', full_name: ' Asha Rao ', slug: 'asha', city: 'Pune', state: 'Maharashtra', job_title: 'Engineer', company_name: 'Acme', company_logo_url: null, open_to_freshers: true, work_email_verified: false, active_this_week: true, ...over })

describe('public people list', () => {
  it('maps a row and tidies the text', () => {
    const p = mapPublicPerson(row())
    expect(p).toMatchObject({ id: 'u1', name: 'Asha Rao', place: 'Pune, Maharashtra', company: 'Acme', openToFreshers: true, activeThisWeek: true, logoUrl: null })
  })

  it('copes with missing values', () => {
    const p = mapPublicPerson({ user_id: 'u2' })
    expect(p).toMatchObject({ id: 'u2', name: '', place: '', company: '', openToFreshers: false, activeThisWeek: false })
  })

  it('puts people active this week first, then by company', () => {
    const people = [row({ user_id: 'a', company_name: 'Zed', active_this_week: false }), row({ user_id: 'b', company_name: 'Beta' }), row({ user_id: 'c', company_name: 'Acme' })].map(mapPublicPerson)
    expect(sortPublicPeople(people).map((p) => p.id)).toEqual(['c', 'b', 'a'])
  })

  it('finds people by company first', () => {
    const people = [row({ user_id: 'a', company_name: 'Google India' }), row({ user_id: 'b', company_name: 'Acme', job_title: 'Google Ads lead' })].map(mapPublicPerson)
    const found = searchPublicPeople(people, ' google ')
    expect(found.exact).toBe(true)
    expect(found.matches.map((p) => p.id)).toEqual(['a'])
  })

  it('falls back to job title, name or place and says it is not a company match', () => {
    const people = [row({ user_id: 'a', company_name: 'Acme', job_title: 'Data engineer' })].map(mapPublicPerson)
    expect(searchPublicPeople(people, 'data')).toMatchObject({ exact: false })
    expect(searchPublicPeople(people, 'data').matches).toHaveLength(1)
    expect(searchPublicPeople(people, 'nothing').matches).toHaveLength(0)
  })

  it('reads the extra details and knows when there are none', () => {
    const d = mapPublicDetail({ bio: ' Builds things ', skills: ['Java', '', 3, 'SQL'], years_experience: 4 })
    expect(d).toEqual({ bio: 'Builds things', skills: ['Java', 'SQL'], years: 4 })
    expect(hasDetail(d)).toBe(true)
    expect(hasDetail(mapPublicDetail({ bio: null, skills: null, years_experience: 0 }))).toBe(false)
    expect(hasDetail(undefined)).toBe(false)
  })

  it('returns everyone for an empty search', () => {
    const people = [row()].map(mapPublicPerson)
    expect(searchPublicPeople(people, '  ')).toEqual({ matches: people, exact: true })
  })
})
