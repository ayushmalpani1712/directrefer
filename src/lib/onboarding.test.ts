import { describe, it, expect } from 'vitest'
import { onboardingFor } from './onboarding'

describe('onboardingFor', () => {
  it('scores a job seeker from real profile data and links each step', () => {
    const res = onboardingFor('student', {
      name: 'Asha', headline: '', skills: ['a', 'b', 'c'], experienceCount: 0, hasResume: true, requestCount: 0,
    })
    expect(res.items.map((i) => [i.id, i.done])).toEqual([
      ['headline', false], ['skills', true], ['experience', false], ['resume', true], ['first_request', false],
    ])
    expect(res.pct).toBe(40)
    expect(res.items.every((i) => i.href.startsWith('/app/'))).toBe(true)
    expect(res.next?.id).toBe('headline')
  })

  it('scores a professional', () => {
    const res = onboardingFor('professional', {
      company: 'Acme', bio: 'x'.repeat(60), skills: ['a'], openPositions: ['SDE'], referralPolicy: '', openForReferrals: true,
    })
    expect(res.items.find((i) => i.id === 'skills')?.done).toBe(false)
    expect(res.items.find((i) => i.id === 'policy')?.done).toBe(false)
    expect(res.complete).toBe(false)
  })

  it('reports complete when every step is done', () => {
    const res = onboardingFor('recruiter', { company: 'Acme', jobCount: 2 })
    expect(res.complete).toBe(true)
    expect(res.pct).toBe(100)
    expect(res.next).toBeUndefined()
  })

  it('has no steps when there is no profile section', () => {
    expect(onboardingFor(null, {}).items).toEqual([])
  })
  it('counts company and role as done only when both the company and the job title are filled', () => {
    const item = (d: Parameters<typeof onboardingFor>[1]) => onboardingFor('professional', d).items.find((x) => x.id === 'company')?.done
    expect(item({ company: 'Acme' })).toBe(false)
    expect(item({ jobTitle: 'Engineer' })).toBe(false)
    expect(item({ company: 'Acme', jobTitle: 'Engineer' })).toBe(true)
  })
})
