import sql from '../../database/72-professional-anon-columns.sql?raw'
import { describe, expect, it } from 'vitest'
import { PROFESSIONAL_PUBLIC_COLUMNS } from '@/lib/publicColumns'

const granted = (sql.match(/GRANT SELECT \(([^)]+)\)\s+ON public\.profiles_professional TO anon/i)?.[1] ?? '')
  .split(',')
  .map((c: string) => c.trim())
  .filter(Boolean)

describe('signed-out columns for professional profiles', () => {
  it('the public page asks only for what migration 72 lets signed-out visitors read', () => {
    expect([...PROFESSIONAL_PUBLIC_COLUMNS].sort()).toEqual([...granted].sort())
  })

  it('covers the columns the public referral jobs list reads', () => {
    for (const c of ['user_id', 'job_title', 'company_name', 'skills', 'open_for_referrals', 'college']) expect(granted).toContain(c)
  })

  it('keeps private columns out', () => {
    for (const c of ['work_email', 'languages', 'department', 'referral_policy', 'profile_completeness', 'deleted_at', 'updated_at', 'show_on_find', 'is_open_to_work']) {
      expect(granted).not.toContain(c)
    }
  })
})
