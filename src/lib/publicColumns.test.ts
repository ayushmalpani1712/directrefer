import grantSqlRaw from '../../database/72-professional-anon-columns.sql?raw'
import viewSqlRaw from '../../database/73-professional-public-view.sql?raw'
import { describe, expect, it } from 'vitest'
import { PROFESSIONAL_PUBLIC_COLUMNS, PROFESSIONAL_PUBLIC_VIEW } from '@/lib/publicColumns'

const grantSql = grantSqlRaw.replace(/\r\n/g, '\n')
const viewSql = viewSqlRaw.replace(/\r\n/g, '\n')

const granted = (grantSql.match(/GRANT SELECT \(([^)]+)\)\s+ON public\.profiles_professional TO anon/i)?.[1] ?? '')
  .split(',')
  .map((c: string) => c.trim())
  .filter(Boolean)

const viewBody = viewSql.slice(viewSql.indexOf('SELECT\n'), viewSql.indexOf('FROM public.profiles_professional'))
const viewColumns = viewBody
  .replace(/^SELECT\s*/, '')
  .split(/,\s*\n/)
  .map((line: string) => (line.match(/AS (\w+)\s*$/) ?? line.match(/p\.(\w+)\s*$/))?.[1] ?? '')
  .filter(Boolean)

describe('signed-out columns for professional profiles', () => {
  it('the public page asks only for what migration 72 lets signed-out visitors read', () => {
    expect([...PROFESSIONAL_PUBLIC_COLUMNS].sort()).toEqual([...granted].sort())
  })

  it('the public view offers exactly the same columns', () => {
    expect(viewSql).toContain(`VIEW public.${PROFESSIONAL_PUBLIC_VIEW}`)
    expect([...viewColumns].sort()).toEqual([...PROFESSIONAL_PUBLIC_COLUMNS].sort())
  })

  it('the public view blanks the company when the professional hid it', () => {
    expect(viewBody).toMatch(/CASE WHEN p\.hide_company IS TRUE THEN NULL ELSE p\.company_name END AS company_name/)
  })

  it('covers the columns the public referral jobs list reads', () => {
    for (const c of ['user_id', 'job_title', 'company_name', 'skills', 'open_for_referrals', 'college']) expect(granted).toContain(c)
  })

  it('keeps private columns out', () => {
    for (const c of ['work_email', 'languages', 'department', 'referral_policy', 'profile_completeness', 'deleted_at', 'updated_at', 'show_on_find', 'is_open_to_work']) {
      expect(granted).not.toContain(c)
      expect(viewColumns).not.toContain(c)
    }
  })
})

describe('pages that signed-out visitors open', () => {
  const pages = import.meta.glob(['../pages/ReferralJobs.tsx', '../pages/ProfessionalPublic.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>
  const referralJobs = pages['../pages/ReferralJobs.tsx']
  const professionalPublic = pages['../pages/ProfessionalPublic.tsx']

  it('referral jobs reads professionals from the public view, never the table', () => {
    expect(referralJobs).toContain('.from(PROFESSIONAL_PUBLIC_VIEW)')
    expect(referralJobs).not.toContain("from('profiles_professional')")
  })

  it('the public professional page reads the view when signed out', () => {
    expect(professionalPublic).toContain('.from(user ? PROFESSIONAL_DIRECTORY_VIEW : PROFESSIONAL_PUBLIC_VIEW)')
  })

  it('the public professional page never reads the professional table directly', () => {
    expect(professionalPublic).not.toContain("from('profiles_professional')")
  })
})
