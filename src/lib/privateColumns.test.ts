import { describe, expect, it } from 'vitest'

const files = import.meta.glob(['../**/*.ts', '../**/*.tsx', '!../**/*.test.ts', '!../**/*.test.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const HIDDEN = {
  users: ['email', 'mobile', 'work_email', 'id_card_url'],
  profiles_job_seeker: ['screening_score', 'quality_tier', 'resume_text', 'screening_status'],
} as const

type Hit = { file: string; table: string; select: string }

function directReads(): Hit[] {
  const hits: Hit[] = []
  for (const [file, src] of Object.entries(files)) {
    for (const table of Object.keys(HIDDEN)) {
      const re = new RegExp(`from\\('${table}'\\)([\\s\\S]{0,400}?)\\.select\\(\\s*(?:'([^']*)'|\`([^\`]*)\`|\\))`, 'g')
      for (const m of src.matchAll(re)) {
        const between = m[1]
        if (/from\(|\.insert\(|\.update\(|\.upsert\(|\.delete\(/.test(between)) continue
        hits.push({ file, table, select: m[2] ?? m[3] ?? '' })
      }
      const embed = new RegExp(`\\b${table}(?:![a-z_]+)?\\(([^)]*)\\)`, 'g')
      for (const m of src.matchAll(embed)) hits.push({ file, table, select: m[1] })
    }
  }
  return hits
}

const columnsOf = (select: string) => select.split(',').map((c) => c.trim().split(/[\s:]/)[0]).filter(Boolean)

describe('private columns stay behind server-side checks', () => {
  it('no page reads every column of users or profiles_job_seeker', () => {
    const star = directReads().filter((h) => h.select.trim() === '*' || h.select.trim() === '')
    expect(star.map((h) => `${h.file} ${h.table}`)).toEqual([])
  })

  it('no page reads a hidden column straight from the table', () => {
    const bad = directReads().filter((h) => columnsOf(h.select).some((c) => (HIDDEN[h.table as keyof typeof HIDDEN] as readonly string[]).includes(c)))
    expect(bad.map((h) => `${h.file} ${h.table}: ${h.select}`)).toEqual([])
  })

  it('no page filters users by email directly', () => {
    const bad = Object.entries(files).filter(([, src]) => /from\('users'\)[\s\S]{0,200}?\.eq\('email'/.test(src)).map(([f]) => f)
    expect(bad).toEqual([])
  })
})

describe('writes and exports that would read hidden columns back', () => {
  it('job seeker and user writes do not ask for the whole row back', () => {
    const bad: string[] = []
    for (const [file, src] of Object.entries(files)) {
      for (const table of Object.keys(HIDDEN)) {
        const re = new RegExp(`from\\('${table}'\\)\\s*\\.(?:update|insert|upsert)\\([^)]*\\)[\\s\\S]{0,120}?\\.select\\(\\s*(?:'\\*')?\\s*\\)`, 'g')
        for (const m of src.matchAll(re)) if (!/from\(/.test(m[0].slice(10))) bad.push(`${file} ${table}`)
      }
    }
    expect(bad).toEqual([])
  })

  it('"download my data" takes the account and job seeker rows from my_private_profile', () => {
    const src = files['./exportMyData.ts']
    expect(src).toContain('fetchMyPrivateProfile()')
    expect(src).toMatch(/s\.key === 'account' \|\| s\.key === 'job_seeker_profile'/)
  })
})
