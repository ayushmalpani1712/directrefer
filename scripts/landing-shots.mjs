import { createRequire } from 'module';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('@playwright/test');
const fs = require('fs');
const env = Object.fromEntries(fs.readFileSync('e2e/.env.test.local','utf8').split(/\r?\n/).filter(l=>l.includes('=')).map(l=>[l.slice(0,l.indexOf('=')).trim(), l.slice(l.indexOf('=')+1).trim().replace(/^["']|["']$/g,'')]));
const out = 'public/landing';
const B = 'https://www.directrefer.in';
const view = process.argv[2] || 'looking';
const acct = view === 'looking' ? ['E2E_STUDENT_EMAIL', 'E2E_STUDENT_PASSWORD'] : ['E2E_PROFESSIONAL_EMAIL', 'E2E_PROFESSIONAL_PASSWORD'];
const NAMES = ['Ananya Rao', 'Karan Mehta', 'Sneha Joshi', 'Vikram Nair', 'Nikhil Bose', 'Meera Pillai', 'Arjun Shah', 'Divya Menon', 'Rohan Gupta', 'Isha Kapoor', 'Aditya Verma', 'Pooja Iyer', 'Sameer Khan', 'Neha Reddy', 'Tarun Das', 'Kavya Nair'];
const nameFor = new Map(); const sample = (id) => { if (!nameFor.has(id)) nameFor.set(id, NAMES[nameFor.size % NAMES.length]); return nameFor.get(id); };
let meId = null; let selfQuery = false;
const LOOK = [
  { job_title: 'Backend engineer', status: 'referral_submitted', pipeline_stage: 'referral_submitted', progress: 90 },
  { job_title: 'Platform engineer', status: 'accepted', pipeline_stage: 'accepted', progress: 75 },
  { job_title: 'Data engineer', status: 'under_review', pipeline_stage: 'under_review', progress: 40 },
  { job_title: 'Software engineer II', status: 'requested', pipeline_stage: 'requested', progress: 20 },
];
const REFER = [
  { job_title: 'Frontend engineer', status: 'requested', pipeline_stage: 'requested', progress: 20 },
  { job_title: 'QA engineer', status: 'requested', pipeline_stage: 'requested', progress: 20 },
  { job_title: 'Backend engineer', status: 'accepted', pipeline_stage: 'accepted', progress: 75 },
  { job_title: 'Data analyst', status: 'referral_submitted', pipeline_stage: 'referral_submitted', progress: 90 },
  { job_title: 'Product designer', status: 'referral_submitted', pipeline_stage: 'referral_submitted', progress: 90 },
];
const order = [];
const POOL = ['1993e9ad-934f-4a0e-b0f8-1bc9cbdd85ac', 'ab28b50d-ce68-48f6-a7ad-013b9b5d8286', 'a39a06a2-d2f7-43b2-bfbf-8b5114edf52c', '9b476461-3573-41a8-a587-c81cd5bb9169', 'cd136737-dc35-494a-a21b-d00eed46b30a'];
const fix = (v, table) => {
  if (Array.isArray(v)) { let rows = v.map((x) => fix(x, table)); if (table === 'referrals' && rows[0] && 'status' in rows[0]) { const plan = view === 'looking' ? LOOK : REFER; rows = rows.filter((r) => { if (r.id && !order.includes(r.id)) order.push(r.id); return !r.id || order.indexOf(r.id) < plan.length; }).map((r) => { const o = plan[order.indexOf(r.id)] ?? plan[0]; const n = { ...r }; for (const k of Object.keys(o)) if (k in n) n[k] = o[k]; if ('note' in n) n.note = 'I have built and run services like the ones in this role, and my resume is attached.'; if ('job_url' in n) n.job_url = 'https://careers.example.com/jobs/4821'; const other = view === 'looking' ? 'professional' : 'requester'; const pid = POOL[order.indexOf(r.id) % POOL.length]; if (other + '_id' in n) n[other + '_id'] = pid; if (n[other] && typeof n[other] === 'object') n[other] = { ...n[other], id: pid, full_name: sample(pid) }; return n; }); } return rows; }
  if (v && typeof v === 'object') { const n = {}; for (const [k, x] of Object.entries(v)) n[k] = fix(x, table); const id = n.id ?? n.user_id ?? (selfQuery ? meId : undefined); if (typeof n.full_name === 'string') n.full_name = id === meId ? 'Priya Nair' : sample(id ?? n.full_name); if ('is_open_to_work' in n) n.is_open_to_work = true; if (typeof n.company_name === 'string' && n.company_name) n.company_name = id === meId ? 'Northwind Labs' : 'a fintech company'; return n; }
  if (typeof v === 'string') return v.replace(/E2E Test (Student|Professional|Recruiter)/g, 'Priya Nair').replace(/QA Automation Headline \d+/g, 'Backend engineer, 3 years in payments').replace(/DirectRefer Labs|Directrefer/g, 'Northwind Labs').replace(/QA University of Testing/g, 'Pune University');
  return v;
};
const b = await chromium.launch({ channel: 'chromium' });
const conv = await b.newPage();
const webp = async (png, file) => { const d = await conv.evaluate(async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.9); }, png.toString('base64')); const buf = Buffer.from(d.split(',')[1], 'base64'); fs.writeFileSync(`${out}/${file}`, buf); console.log(file, Math.round(buf.length / 1024) + 'KB'); };
const readRpc = /rpc\/(my_block_list|seeker_resume_paths|check_session_invalidated|count_suspicious_activity)/;
for (const [w, h, x] of [[1280, 800, ''], [390, 680, '-mobile']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 500, hasTouch: w < 500, reducedMotion: 'reduce', timezoneId: 'Asia/Kolkata' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  await p.route(/\/(rest\/v1|functions\/v1|api|storage\/v1)\//, async (r) => { const m = r.request().method(); const u = r.request().url();
    if (m === 'GET' && /rest\/v1\//.test(u)) { const res = await r.fetch(); const t = await res.text(); const table = u.split('rest/v1/')[1].split('?')[0]; if (table === 'notifications' || table === 'messages' || table === 'conversations' || table === 'announcements') return r.fulfill({ response: res, body: '[]' }); try { selfQuery = Boolean(meId) && decodeURIComponent(u).includes('id=eq.' + meId); const body = JSON.stringify(fix(JSON.parse(t), table)); selfQuery = false; return r.fulfill({ response: res, body }); } catch { return r.fulfill({ response: res, body: t }); } }
    if (['GET', 'HEAD', 'OPTIONS'].includes(m) || readRpc.test(u)) return r.continue(); return r.abort(); });
  p.on('response', async (res) => { if (/auth\/v1\/token/.test(res.url())) { try { meId = (await res.json()).user?.id ?? meId; } catch {} } });
  await p.goto(B + '/login', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Reject' }).click();
  await p.locator('#lg-email').fill(env[acct[0]]); await p.locator('#lg-password').fill(env[acct[1]]); await p.getByRole('button', { name: 'Sign in with email' }).click(); await p.waitForURL((u) => !/login/.test(u.toString())); await p.waitForLoadState('networkidle');
  meId = await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('dr_welcome_')) localStorage.removeItem(k); const id = JSON.parse(Object.entries(localStorage).find(([k]) => /auth-token/.test(k))[1]).user.id; localStorage.setItem('dr_welcome_' + id, JSON.stringify({ snoozedUntil: Date.now() + 9e9, shownCount: 2 })); localStorage.setItem('dr_can_refer_dismissed', '1'); return id; });
  await p.clock.install({ time: new Date('2027-01-02T09:30:00+05:30') });
  await p.goto(B + '/app/dashboard' + (view === 'referring' ? '?tab=referring' : ''), { waitUntil: 'networkidle' });
  await p.clock.runFor(4000); await p.waitForTimeout(1500);
  if (view === 'referring') { const t = p.getByRole('tab', { name: /People I can refer/ }); if (await t.count()) { await t.click(); await p.clock.runFor(1000); await p.waitForTimeout(800); } else console.log('NO referring tab'); }
  await p.evaluate(() => document.fonts.ready);
  await webp(await p.screenshot(), `${view}${x}.webp`);
  await ctx.close();
}
await b.close();
