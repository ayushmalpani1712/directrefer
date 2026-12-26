import { describe, expect, it } from 'vitest'
import type { Professional } from '@/data/constants'
import { loadsOwnProfessional, mergeOwnProfessional } from '@/lib/ownProfessional'

const pro = (id: string, openForReferrals = false) => ({ id, openForReferrals } as Professional)

describe('own professional profile', () => {
  it('is loaded for admins as well as personal accounts', () => {
    expect(loadsOwnProfessional('individual')).toBe(true)
    expect(loadsOwnProfessional('admin')).toBe(true)
    expect(loadsOwnProfessional('recruiter')).toBe(false)
  })

  it('adds an admin\'s saved row so their switches survive a reload', () => {
    const out = mergeOwnProfessional('admin', [pro('a')], pro('me', true), pro('me'))
    expect(out.find((p) => p.id === 'me')?.openForReferrals).toBe(true)
  })

  it('never adds a placeholder for an admin with no professional row', () => {
    expect(mergeOwnProfessional('admin', [pro('a')], null, pro('me'))).toEqual([pro('a')])
  })

  it('keeps the placeholder for a person whose My Work row is not readable yet', () => {
    expect(mergeOwnProfessional('individual', [], null, pro('me')).map((p) => p.id)).toEqual(['me'])
  })

  it('does not duplicate a row that is already in the list', () => {
    expect(mergeOwnProfessional('admin', [pro('me')], pro('me', true), pro('me'))).toHaveLength(1)
  })
})
