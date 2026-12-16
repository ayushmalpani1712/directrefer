import viewSqlRaw from '../../database/75-public-profiles-no-linkedin.sql?raw'
import { describe, expect, it } from 'vitest'

const viewSql = viewSqlRaw.replace(/\r\n/g, '\n')

const pages = import.meta.glob(['../pages/*Public.tsx', '../pages/ReferralJobs.tsx', '../components/HeadManager.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const publicProfilesSelects = Object.entries(pages).flatMap(([file, src]) =>
  [...src.matchAll(/from\('public_profiles'\)\s*\.select\('([^']*)'\)/g)].map((m) => ({ file, columns: m[1].split(',').map((c) => c.trim()) })),
)

describe('public_profiles without LinkedIn links', () => {
  it('no page asks public_profiles for a LinkedIn link', () => {
    expect(publicProfilesSelects.length).toBeGreaterThan(5)
    for (const s of publicProfilesSelects) expect(s.columns, s.file).not.toContain('linkedin')
  })

  it('the signed-out professional page asks whether a LinkedIn link exists', () => {
    expect(publicProfilesSelects.some((s) => s.file.endsWith('ProfessionalPublic.tsx') && s.columns.includes('has_linkedin'))).toBe(true)
  })

  it('migration 75 blanks the link and adds has_linkedin', () => {
    expect(viewSql).toMatch(/NULL::text AS linkedin/)
    expect(viewSql).toMatch(/\(u\.linkedin IS NOT NULL AND btrim\(u\.linkedin\) <> ''\) AS has_linkedin/)
  })
})
