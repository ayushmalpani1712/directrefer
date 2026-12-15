import { createClient } from '@supabase/supabase-js'
import { readFileSync, writeFileSync } from 'node:fs'
import { normalizeSkills } from '../src/lib/skills.ts'

const TABLES = ['profiles_job_seeker', 'profiles_professional']
const args = process.argv.slice(2)
const apply = args.includes('--apply')
const confirmUrl = args.find((a) => a.startsWith('--confirm-url='))?.slice('--confirm-url='.length)
const out = args.find((a) => a.startsWith('--out='))?.slice('--out='.length) ?? 'skills-cleanup-report.json'

function loadEnv(file) {
  try {
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  } catch { /* optional */ }
}
loadEnv('.env.local')
loadEnv('.env')

const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Needs SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.')
  process.exit(1)
}
if (apply && confirmUrl !== url) {
  console.error('Refusing to write: pass --confirm-url=<the exact Supabase URL> together with --apply.')
  process.exit(1)
}

const db = createClient(url, key, { auth: { persistSession: false } })
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])

const report = { project: new URL(url).hostname.split('.')[0], mode: apply ? 'apply' : 'dry-run', tables: {} }
for (const table of TABLES) {
  const { data, error } = await db.from(table).select('user_id, skills')
  if (error) { console.error(table, error.message); process.exit(1) }
  const changes = []
  for (const row of data) {
    const before = Array.isArray(row.skills) ? row.skills : row.skills == null ? [] : [String(row.skills)]
    const after = normalizeSkills(row.skills)
    if (!same(before, after)) changes.push({ user_id: row.user_id, before, after })
  }
  report.tables[table] = { rows: data.length, toChange: changes.length, changes }
  if (apply) {
    for (const c of changes) {
      const { error: e } = await db.from(table).update({ skills: c.after }).eq('user_id', c.user_id)
      if (e) { console.error(table, c.user_id, e.message); process.exit(1) }
    }
  }
}

writeFileSync(out, JSON.stringify(report, null, 2))
for (const [t, r] of Object.entries(report.tables)) console.log(`${t}: ${r.rows} rows, ${r.toChange} ${apply ? 'updated' : 'would change'}`)
console.log(`Report written to ${out}${apply ? '' : ' (dry run, nothing written to the database)'}`)
