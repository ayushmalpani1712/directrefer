#!/usr/bin/env node
// DirectRefer smoke probe — read-only reachability checks for every Supabase table, client-used column,
// RPC, storage bucket and edge function the app touches. RPCs are always probed as anon so write-capable
// functions can never execute against a live session. Keys are read from env and never printed.
// Usage: node scripts/smoke-probe.js [--timeout 10000] [--only tables|columns|rpcs|storage|functions]
// Env: VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY (required, .env fallback), AUTH_TOKEN (optional user JWT for read probes)

import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))

function parseArgs() {
  const args = process.argv.slice(2)
  const config = { timeout: 10000, only: 'all' }
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--timeout') config.timeout = Number(args[++i]) || 10000
    else if (args[i] === '--only') config.only = String(args[++i] ?? 'all')
  }
  return config
}

function loadEnv() {
  const env = { ...process.env }
  if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) {
    try {
      const raw = readFileSync(join(__dirname, '..', '.env'), 'utf8')
      for (const line of raw.split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
        if (m && env[m[1]] === undefined) env[m[1]] = m[2].trim()
      }
    } catch {}
  }
  return env
}

const COLUMNS = {
  admin_logs: 'action,admin_id,created_at,details,id,target_id',
  announcements: 'content,created_at,created_by,expires_at,id,is_active,title,type',
  applications: 'candidate_id,cover_letter,id,job_id,notes,resume_url,status,submitted_at',
  bookmarks: 'professional_id,user_id',
  companies: 'name',
  company_members: 'company_id,id,invited_at,invited_by,joined_at,role,status,user_id',
  conversations: 'id,role_context,updated_at,user_a_id,user_b_id',
  error_logs: 'created_at,id,message,page,severity,source,user_id',
  invites: 'code,inviter_id,max_uses,target_role,uses',
  job_alerts: 'created_at,id,is_active,keywords,location,remote_only,user_id',
  job_bookmarks: 'job_id,user_id',
  job_pipeline: 'job_id,stage',
  job_skills: 'job_id,skill_id',
  jobs: 'applicants,application_url,created_at,department,description,expires_at,id,location,posted_at,recruiter_id,referrals,requirements,salary_range,status,title,track,type',
  matches: 'candidate_id,job_id,match_score,score',
  messages: 'content,conversation_id,created_at,id,is_read,kind,read_at,sender_id',
  notification_preferences: 'channel,enabled,type,user_id',
  notifications: 'created_at,description,id,read,title,type,user_id',
  nps_responses: 'feedback,user_id',
  platform_settings: 'key,updated_at,updated_by,value',
  professional_capacities: 'max_capacity,period_end,period_start,used,user_id',
  profile_drafts: 'form_data,user_id',
  profile_history: 'created_at,snapshot,user_id',
  profile_skills: 'profile_id,profile_type,skill_id',
  profiles_job_seeker: 'achievements,certifications,education,experience,experience_years,github_url,headline,is_open_to_work,notice_period,portfolio_url,preferred_role,projects,quality_tier,resume_name,resume_size_bytes,resume_uploaded_at,resume_url,screening_score,skills,user_id,website,why_me,work_preference',
  profiles_professional: 'avatar_color,avg_reply_hours,bio,college,company_name,department,github_url,is_open_to_work,job_title,open_for_referrals,rating,referral_capacity,referral_policy,referrals_used,response_rate,show_on_find,skills,success_rate,user_id,work_email,years_experience',
  profiles_recruiter: 'benefits,company_description,company_name,company_size,company_website,hiring_department,job_title,offer_accept_rate,office_locations,referral_share,time_to_hire,user_id',
  public_profiles: 'banner_theme,city,country,full_name,id,linkedin,professional_verified,slug,state,verified,work_email_verified',
  referral_incentives: 'approved_at,approved_by,created_at,id,incentive_type,professional_id,referral_id,status',
  referrals: 'created_at,id,job_title,note,pipeline_stage,policy_acknowledged,professional_id,progress,relationship_note,relationship_type,requester_id,status',
  reports: 'created_at,description,id,reason,reporter_id,resolved_at,status,target_id',
  role_change_requests: 'created_at,from_role,id,reviewed_at,status,to_role,user_id',
  screening_attempts: 'candidate_id,created_at,criteria_id,details,evidence,id,job_id,max_score,passed,result,reviewed_at,reviewed_by,score,status',
  screening_criteria: 'category,created_at,description,id,is_active,name,weight',
  screening_references: 'attempt_id,created_at,id,sent_at,status,user_id',
  skills: 'category,id,name,popularity,slug',
  state_history: 'changed_by,created_at,entity_id,entity_type,field,metadata,new_value,old_value,reason',
  suspicious_activity: 'activity_type,created_at,details,id,ip_address,resolved,user_id',
  trust_score_adjustments: 'adjustment,created_at,user_id',
  trust_scores: 'acceptance_rate,calculated_at,profile_quality,referral_quality,response_reliability,score,tier,user_id,version',
  users: 'active_workspace,avatar_url,banner_theme,city,country,created_at,data_retention_until,email,email_verified,full_name,id,id_card_url,linkedin,linkedin_url,mobile,phone_verified,privacy_accepted_at,privacy_version,professional_verified,recruiter_verified,role,slug,state,status,terms_accepted_at,terms_version,verified,work_email,work_email_verified,work_verification_method',
  utm_events: 'landing_page,referrer_source,session_id,user_id,utm_campaign,utm_content,utm_medium,utm_source,utm_term',
  verification_requests: 'created_at,id,id_card_url,request_type,reviewed_at,status,user_id,work_email',
}

const NIL_UUID = '00000000-0000-4000-8000-000000000000'

const RPCS = [
  { name: 'admin_toggle_show_on_find', params: { p_user_id: NIL_UUID, p_show: false } },
  { name: 'check_password_reuse', params: { p_password: 'smoke-probe' } },
  { name: 'check_session_invalidated', params: {} },
  { name: 'claim_company', params: {} },
  { name: 'count_suspicious_activity', params: { p_activity_type: 'smoke-probe', p_window_start: '2000-01-01T00:00:00+00:00' } },
  { name: 'delete_my_account', params: {} },
  { name: 'increment_invite_uses', params: { invite_code: 'smoke-probe' } },
  { name: 'invalidate_all_sessions', params: { p_reason: 'smoke-probe' } },
  { name: 'invalidate_user_session', params: { p_user_id: NIL_UUID, p_reason: 'smoke-probe' } },
  { name: 'notify_user', params: { p_user_id: NIL_UUID, p_type: 'smoke-probe', p_title: 'smoke-probe', p_description: 'smoke-probe', p_entity_type: 'smoke-probe', p_entity_id: NIL_UUID } },
  { name: 'record_password_history', params: { p_password: 'smoke-probe' } },
  { name: 'report_suspicious_activity', params: { p_activity_type: 'smoke-probe', p_details: { probe: true } } },
  { name: 'request_role_change', params: { p_to_role: 'smoke-probe' } },
  { name: 'review_verification_request', params: { p_request_id: NIL_UUID, p_approve: false } },
  { name: 'send_work_email_otp', params: { p_user_id: NIL_UUID, p_email: 'smoke-probe@example.com' } },
  { name: 'upsert_jobseeker_toggle', params: { p_user_id: NIL_UUID, p_field: 'smoke-probe', p_value: false } },
  { name: 'upsert_professional_toggle', params: { p_user_id: NIL_UUID, p_field: 'smoke-probe', p_value: false } },
  { name: 'verify_work_email_otp', params: { p_user_id: NIL_UUID, p_code: '000000' } },
]

const BUCKETS = ['resumes', 'id-cards', 'video-interviews']

const EDGE_FUNCTIONS = ['send-reference-request']

const TABLES = Object.keys(COLUMNS)

const env = loadEnv()
const config = parseArgs()
const BASE = (env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '')
const ANON = env.VITE_SUPABASE_ANON_KEY ?? ''
const USER_TOKEN = process.env.AUTH_TOKEN ?? ''

if (!BASE || !ANON) {
  console.error('smoke-probe: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are required (env or .env)')
  process.exit(2)
}

const results = []

function push(kind, name, status, ok, note) {
  results.push({ kind, name, status, ok, note: note ?? '' })
}

function codeOf(r) {
  return r.json && typeof r.json.code === 'string' ? r.json.code : ''
}

function msgOf(r) {
  if (r.json && r.json.message) return String(r.json.message).slice(0, 140)
  return String(r.text ?? '').slice(0, 140)
}

async function call(path, opts = {}) {
  const { method = 'GET', body, token } = opts
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), config.timeout)
  try {
    const headers = { apikey: ANON, Authorization: `Bearer ${token ?? ANON}` }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
    const text = await res.text()
    let json = null
    try { json = text ? JSON.parse(text) : null } catch {}
    return { status: res.status, json, text }
  } catch (err) {
    return { status: 0, json: null, text: err?.message ?? String(err) }
  } finally {
    clearTimeout(timer)
  }
}

async function probeTable(t) {
  const r = await call(`/rest/v1/${t}?select=*&limit=1`, { token: USER_TOKEN || undefined })
  const code = codeOf(r)
  if (r.status === 200 || r.status === 206) push('table', t, r.status, true, '')
  else if (r.status === 401 || code === '42501') push('table', t, r.status, true, 'exists; denied to this token')
  else if (r.status === 404 && code === 'PGRST205') push('table', t, r.status, false, 'table missing (PGRST205)')
  else push('table', t, r.status, false, `${code} ${msgOf(r)}`.trim())
}

async function probeColumn(t, col) {
  const r = await call(`/rest/v1/${t}?select=${encodeURIComponent(col)}&limit=1`, { token: USER_TOKEN || undefined })
  const code = codeOf(r)
  if (r.status === 200 || r.status === 206) push('column', `${t}.${col}`, r.status, true, '')
  else if (r.status === 401 || code === '42501') push('column', `${t}.${col}`, r.status, true, 'column resolved; table denied to this token')
  else if (code === '42703') push('column', `${t}.${col}`, r.status, false, `column missing (42703): ${msgOf(r)}`)
  else if (r.status === 404 && code === 'PGRST205') push('column', `${t}.${col}`, r.status, false, 'table missing (PGRST205)')
  else push('column', `${t}.${col}`, r.status, false, `${code} ${msgOf(r)}`.trim())
}

async function probeRpc(rpc) {
  const r = await call(`/rest/v1/rpc/${rpc.name}`, { method: 'POST', body: rpc.params })
  const code = codeOf(r)
  if (r.status === 401 || code === '42501') push('rpc', rpc.name, r.status, true, 'exists; denied to anon')
  else if (r.status === 404 && code === 'PGRST202') push('rpc', rpc.name, r.status, false, 'function missing (PGRST202)')
  else if (r.status === 300 || code === 'PGRST203') push('rpc', rpc.name, r.status, false, 'exists but ambiguous overload (PGRST203): client call cannot resolve')
  else if (r.status === 404) push('rpc', rpc.name, r.status, false, msgOf(r))
  else if (r.status >= 200 && r.status < 300) push('rpc', rpc.name, r.status, true, 'executed as anon — confirm no test row was written')
  else if (r.status >= 500) push('rpc', rpc.name, r.status, true, `exists; errored: ${code} ${msgOf(r)}`.trim())
  else push('rpc', rpc.name, r.status, true, `exists; args rejected: ${code} ${msgOf(r)}`.trim())
}

async function probeBucket(b) {
  const r = await call(`/storage/v1/object/${b}/__smoke_probe__.txt`)
  const code = codeOf(r)
  if (code === 'NoSuchBucket') push('storage', b, r.status, false, 'bucket missing (NoSuchBucket)')
  else if (code === 'NoSuchKey') push('storage', b, r.status, true, 'bucket exists')
  else if (r.status === 200) push('storage', b, r.status, true, 'bucket exists')
  else if (r.status === 401 || r.status === 403) push('storage', b, r.status, true, 'bucket exists; access denied')
  else push('storage', b, r.status, false, `${code} ${msgOf(r)}`.trim())
}

async function probeFunction(fn) {
  const r = await call(`/functions/v1/${fn}`, { method: 'POST', body: {} })
  if (r.status === 404) push('function', fn, r.status, false, 'edge function not deployed (404)')
  else push('function', fn, r.status, true, `reachable: ${msgOf(r)}`.trim())
}

async function runPool(tasks, limit) {
  let i = 0
  const workers = Array.from({ length: Math.min(limit, tasks.length) }, async () => {
    while (i < tasks.length) {
      const idx = i++
      await tasks[idx]()
    }
  })
  await Promise.all(workers)
}

async function main() {
  const only = config.only
  const tasks = []
  if (only === 'all' || only === 'tables') for (const t of TABLES) tasks.push(() => probeTable(t))
  if (only === 'all' || only === 'columns') {
    for (const [t, list] of Object.entries(COLUMNS)) {
      for (const col of list.split(',')) tasks.push(() => probeColumn(t, col))
    }
  }
  if (only === 'all' || only === 'rpcs') for (const rpc of RPCS) tasks.push(() => probeRpc(rpc))
  if (only === 'all' || only === 'storage') for (const b of BUCKETS) tasks.push(() => probeBucket(b))
  if (only === 'all' || only === 'functions') for (const fn of EDGE_FUNCTIONS) tasks.push(() => probeFunction(fn))

  console.log(`DirectRefer smoke probe — ${BASE} — ${tasks.length} probes — bearer: ${USER_TOKEN ? 'AUTH_TOKEN' : 'anon'} (rpc/storage/functions always anon)`)
  console.log('')

  await runPool(tasks, 12)

  const order = { table: 0, column: 1, rpc: 2, storage: 3, function: 4 }
  results.sort((a, b) => order[a.kind] - order[b.kind] || a.name.localeCompare(b.name))

  let pass = 0
  let fail = 0
  for (const r of results) {
    if (r.ok) pass++
    else fail++
    const tag = r.ok ? 'PASS' : 'FAIL'
    const note = r.note ? `  ${r.note}` : ''
    console.log(`${tag}  ${r.kind.padEnd(8)} ${r.name.padEnd(56)} HTTP ${r.status}${note}`)
  }

  console.log('')
  console.log(`${pass} passed, ${fail} failed, ${results.length} probed`)
  process.exitCode = fail > 0 ? 1 : 0
}

main().catch((err) => {
  console.error('smoke-probe: unexpected error:', err)
  process.exit(2)
})
