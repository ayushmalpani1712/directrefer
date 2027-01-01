import { writeFileSync, existsSync, mkdirSync, rmSync } from 'fs'
import { pathToFileURL, fileURLToPath } from 'url'
import path from 'path'
import { icons } from 'lucide-react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { chromium } from 'playwright'

const here = path.dirname(fileURLToPath(import.meta.url))
const out = process.argv[2]
const I = (name) => {
  if (!icons[name]) throw new Error('no icon ' + name)
  return renderToStaticMarkup(createElement(icons[name], { size: 18, strokeWidth: 1.75, 'aria-hidden': true })).replace(/class="[^"]*"/, 'class="icon"')
}
const head = (title, css) => `<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="description" content="Design preview. Sample data only.">
<title>${title}</title>
<link rel="preload" href="fonts/hanken-grotesk-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${css}">
</head>
<body>
`
const logo = '<img src="logo-emblem.webp" width="512" height="385" alt=""><span>DirectRefer</span>'

/* ---------- dashboard ---------- */
const STAGES = ['Sent', 'In review', 'Accepted', 'Referred', 'Applied']
const track = (n) => `<span class="track" aria-hidden="true">${STAGES.map((_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span>`
const nav = (items) => `<ul class="nav">${items.map(([label, icon, count, cur]) => `<li><a href="#"${cur ? ' aria-current="page"' : ''}>${I(icon)}${label}${count ? `<b class="num">${count}</b>` : ''}</a></li>`).join('')}</ul>`
const pill = (t, k = '') => `<span class="pill${k ? ` pill--${k}` : ''}">${t}</span>`
const av = (t, s) => `<span class="av${s ? ' av--s' : ''}" aria-hidden="true">${t}</span>`
const panel = (title, link, body) => `<section class="card"><div class="panel__head"><h2>${title}</h2>${link ? `<a href="#">${link}</a>` : ''}</div>${body}</section>`
const refRow = (a, role, text, n, status, kind) => `<a class="row" href="#">${av(a)}<span class="row__main"><strong>${role}</strong><span>${text}</span></span>${track(n)}${pill(status, kind)}${I('ChevronRight')}</a>`
const askRow = (a, name, text, verified) => `<div class="row row--person">${av(a)}<span class="row__main"><strong>${name}</strong><span>${text}</span></span>${verified ? pill('Work email checked', 'ok') : ''}<a class="btn btn--line btn--s" href="#">Ask</a></div>`
const answerRow = (a, name, text) => `<div class="row row--ask">${av(a)}<span class="row__main"><strong>${name}</strong><span>${text}</span></span><span class="row__acts"><button class="btn btn--line btn--s" type="button">Decline</button><button class="btn btn--line btn--s" type="button">Accept</button></span></div>`
const sideRow = (a, name, text, extra = '') => `<a class="row side-row" href="#">${av(a, true)}<span class="row__main"><strong>${name}</strong><span>${text}</span></span>${extra}</a>`
const stat = (l, v) => `<div><dt>${l}</dt><dd class="num">${v}</dd></div>`

const ready = [
  refRow('AR', 'Backend engineer', 'Ananya says your referral is submitted', 4, 'Referred', 'blue'),
  refRow('KM', 'Platform engineer', 'Karan will submit your referral', 3, 'Accepted', 'ok'),
  refRow('SJ', 'Data engineer', 'Sneha is reviewing your profile', 2, 'In review'),
  refRow('VN', 'Software engineer II', 'Waiting for Vikram to review', 1, 'Sent'),
].join('')
const bones = Array.from({ length: 4 }, (_, i) => `<div class="row" aria-hidden="true"><span class="bone bone--av"></span><span class="row__main"><span class="bone" style="width:${[42, 34, 48, 38][i]}%"></span><span class="bone" style="width:${[62, 70, 55, 66][i]}%;margin-top:9px"></span></span><span class="bone" style="width:82px"></span></div>`).join('')
const referrals = `
  <div data-when="ready">${ready}</div>
  <div data-when="loading" hidden role="status"><span class="sr">Loading your referrals</span>${bones}</div>
  <div data-when="empty" hidden class="state">${I('Send')}<strong>No requests yet</strong><p>Browse professionals at companies you like and send your first request.</p><a class="btn btn--line btn--s" href="#">Find professionals</a></div>
  <div data-when="error" hidden class="state state--bad" role="alert">${I('CloudOff')}<strong>Your referrals did not load</strong><p>Check your connection, then try again.</p><button class="btn btn--line btn--s" type="button">Try again</button></div>`

const looking = `
<div class="next" data-when="empty" hidden><div><h2>Send your first referral request</h2><p>Search by company, pick someone open to referrals, and send one short request.</p></div><a class="btn" href="#">Find professionals</a></div>
<div class="next" data-when="loading" hidden aria-hidden="true"><div><span class="bone" style="width:38%;height:16px"></span><span class="bone" style="width:62%;margin-top:12px"></span></div><span class="bone" style="width:140px;height:44px;border-radius:8px"></span></div>
<div class="next" data-when="ready">
  <div><h2>You were referred for Backend engineer</h2><p>Apply on the company site with the referral, then mark it as applied here.</p></div>
  <a class="btn" href="#">Mark as applied</a>
  <ol class="stages" aria-label="Stage 4 of 5: Referred">${STAGES.map((s, i) => `<li class="${i < 3 ? 'on' : i === 3 ? 'now' : ''}">${s}</li>`).join('')}</ol>
</div>
<div class="cols">
  <div class="stack">
    ${panel('Your referrals', 'View all', referrals)}
    ${panel('People you could ask next', 'See all', askRow('RD', 'Rohan D.', 'Engineering manager at a payments company', true) + askRow('MI', 'Meera I.', 'Senior data engineer at a retail company', true) + askRow('TS', 'Tanvi S.', 'Backend engineer at a travel company', false))}
    ${panel('Jobs that match your skills', 'Browse jobs', refRow(I('Briefcase'), 'Backend engineer', 'Software company, Bangalore', 0, '4 matching skills').replace(/<span class="track".*?<\/span>/, '') + refRow(I('Briefcase'), 'API developer', 'Logistics company, Pune', 0, '3 matching skills').replace(/<span class="track".*?<\/span>/, ''))}
  </div>
  <div class="stack">
    <section class="card"><div class="panel__head"><h2>Finish setting up</h2><span class="num" style="color:var(--quiet);font-size:.875rem">3 of 5 done</span></div>
      <div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="60" aria-label="Setup progress"><i style="width:60%"></i></div>
      <a class="row side-row" href="#">${I('Circle')}<span class="row__main"><strong>Add a headline</strong><span>One line on what you do and want next.</span></span>${I('ChevronRight')}</a>
      <a class="row side-row" href="#">${I('Circle')}<span class="row__main"><strong>Upload your resume</strong><span>Professionals read it before they refer you.</span></span>${I('ChevronRight')}</a>
    </section>
    ${panel('Saved professionals', 'All', sideRow('NB', 'Nikhil B.', 'Product manager at a fintech company') + sideRow('IK', 'Isha K.', 'Site reliability engineer at a cloud company') + sideRow('DP', 'Dev P.', 'Staff engineer at a media company'))}
  </div>
</div>`

const referring = `
<div class="next">
  <div><h2>2 requests are waiting for your answer</h2><p>Read each one, then accept or decline. Candidates are told either way.</p></div>
  <a class="btn" href="#">Review requests</a>
</div>
<div class="cols">
  <div class="stack">
    ${panel('Waiting for your answer', 'Open inbox', answerRow('AS', 'Aditi S.', 'Frontend engineer. Resume and note attached.') + answerRow('FK', 'Farhan K.', 'QA engineer. Resume and note attached.'))}
    ${panel('Ready to submit', '', refRow('LM', 'Leela M.', 'Submit the referral at your company, then mark it submitted', 3, 'Accepted', 'ok'))}
    ${panel('Earlier requests', '', refRow('JT', 'Jay T.', 'Waiting for Jay to confirm the referral reached them', 4, 'Referred', 'blue') + refRow('PG', 'Pooja G.', 'Pooja confirmed your referral. Nothing more to do', 5, 'Applied', 'ok'))}
  </div>
  <div class="stack">
    <section class="card"><div class="panel__head"><h2>This month</h2><span class="num" style="color:var(--quiet);font-size:.875rem">3 of 5 used</span></div><div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="5" aria-valuenow="3" aria-label="Requests used this month"><i style="width:60%"></i></div><div class="card__body"><p>You choose how many requests you take. The count starts again on the 1st.</p></div></section>
    ${panel('Messages', 'Open', sideRow('LM', 'Leela M.', 'Thank you, I have added the Job ID.', pill('1', 'blue').replace('class="pill', 'style="min-width:0" class="pill')) + sideRow('JT', 'Jay T.', 'I got the company email today.'))}
    <section class="card"><div class="panel__head"><h2>Invite colleagues</h2></div><div class="card__body"><p>More professionals at your company means more people get referred.</p><button class="btn btn--line btn--s" type="button">${I('Link')}Create invite link</button></div></section>
  </div>
</div>`

const dash = head('DirectRefer dashboard preview', 'dashboard.css') + `<div class="app">
<aside class="side">
  <a class="brand" href="landing-d.html">${logo}</a>
  <button class="quick" type="button">${I('Search')}Search<kbd>Ctrl K</kbd></button>
  <nav aria-label="Main">
    <div class="group">${nav([['Overview', 'LayoutDashboard', 0, true], ['Messages', 'MessageSquare', 1], ['Notifications', 'Bell', 0]])}</div>
    <div class="group"><h2>Get a referral</h2>${nav([['Find professionals', 'Search'], ['My requests', 'Send'], ['Companies', 'Building2'], ['Jobs', 'Briefcase'], ['Applications', 'FileText'], ['Bookmarks', 'Bookmark']])}</div>
    <div class="group"><h2>Give a referral</h2>${nav([['Requests to me', 'Inbox', 2], ['Candidates', 'Users'], ['Top referrers', 'Trophy']])}</div>
  </nav>
  <div class="side__foot">${nav([['Settings', 'Settings'], ['Help', 'CircleQuestionMark']])}
  <button class="me" type="button">${av('PN', true)}Priya N.</button></div>
</aside>
<div class="topbar"><a class="brand" href="landing-d.html">${logo}</a><button type="button" aria-label="Search">${I('Search')}</button><button type="button" aria-label="Notifications">${I('Bell')}</button><button type="button" aria-label="Your account">${av('PN', true)}</button></div>
<main class="sheet"><div class="wrap">
  <header class="head">
    <div><h1>Good morning, Priya</h1><p data-view="looking">2 requests waiting on a professional.</p><p data-view="referring" hidden>2 requests waiting for your answer.</p></div>
    <dl class="stats" data-view="looking">${stat('Sent', 4)}${stat('Waiting', 2)}${stat('Accepted', 2)}</dl>
    <dl class="stats" data-view="referring" hidden>${stat('Waiting', 2)}${stat('Accepted', 3)}${stat('Submitted', 2)}</dl>
  </header>
  <div class="tabs" role="tablist" aria-label="Dashboard view">
    <button role="tab" id="t-looking" aria-controls="p-looking" aria-selected="true">My job search</button>
    <button role="tab" id="t-referring" aria-controls="p-referring" aria-selected="false" tabindex="-1">People I can refer${pill('2')}</button>
  </div>
  <div role="tabpanel" id="p-looking" aria-labelledby="t-looking" data-view="looking">${looking}</div>
  <div role="tabpanel" id="p-referring" aria-labelledby="t-referring" data-view="referring" hidden>${referring}</div>
</div></main>
<nav class="tabbar" aria-label="Main, phone">${[['Home', 'LayoutDashboard', 1], ['Find', 'Search'], ['Requests', 'Send'], ['Messages', 'MessageSquare'], ['More', 'Menu']].map(([l, i, c]) => `<a href="#"${c ? ' aria-current="page"' : ''}>${I(i)}${l}</a>`).join('')}</nav>
</div>
<script>
const q = new URLSearchParams(location.search)
const tabs = [...document.querySelectorAll('[role=tab]')]
const show = (v, focus) => {
  document.querySelectorAll('[data-view]').forEach((e) => { e.hidden = e.dataset.view !== v })
  tabs.forEach((t) => { const on = t.id === 't-' + v; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus() })
}
tabs.forEach((t, i) => {
  t.onclick = () => show(t.id.slice(2))
  t.onkeydown = (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') show(tabs[1 - i].id.slice(2), true) }
})
if (q.get('view')) show(q.get('view'))
const state = q.get('state')
if (state) {
  document.querySelectorAll('[data-when]').forEach((e) => { e.hidden = e.dataset.when !== state })
  const line = document.querySelector('.head p[data-view=looking]'), nums = document.querySelectorAll('.stats[data-view=looking] dd')
  if (state === 'empty') { line.textContent = 'Find someone at a company you want to join and ask for a referral.'; nums.forEach((n) => { n.textContent = '0' }) }
  if (state === 'error') { line.textContent = 'Some of your dashboard could not load.'; document.querySelector('.stats[data-view=looking]').hidden = true }
  if (state === 'loading') {
    line.innerHTML = '<span class="bone" style="width:240px;margin-top:10px"></span>'
    nums.forEach((n) => { n.innerHTML = '<span class="bone" style="width:22px;height:18px;margin:6px 0"></span>' })
    document.querySelectorAll('#p-looking .card').forEach((c) => c.querySelectorAll(':scope > .row').forEach((row) => { row.innerHTML = '<span class="bone bone--av"></span><span class="row__main"><span class="bone" style="width:44%"></span><span class="bone" style="width:68%;margin-top:9px"></span></span>' }))
  }
}
document.addEventListener('click', (e) => { if (e.target.closest('a[href="#"]')) e.preventDefault() })
</script>
</body></html>
`

/* ---------- landing ---------- */
const links = [['/app/professionals', 'Find professionals'], ['/referral-jobs', 'Referral jobs'], ['#how-it-works', 'How it works'], ['#trust', 'Why trust it'], ['/guides', 'Guides']]
const li = (a) => a.map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join('')
const pairs = [
  ['Find the right person', 'Search professionals by company, role or skill. See who has a checked work email and who is open to referrals.', 'Verify your employer', 'A code sent to your work email adds the verified badge. No company mailbox? Ask for a profile review.'],
  ['Send one clear request', 'Add your resume, a short note and the job link or Job ID. A note helper gets you started.', 'Read before you answer', 'Every request comes with the resume, a note and the job. Accept, or decline with a reason the candidate can learn from.'],
  ['Track every step', 'See each request move from sent to applied. We remind the professional, and a request with no reply closes after 14 days.', 'You set the limit', 'Choose how many requests you take each month, or switch off “open to referrals” whenever you need a break.'],
  ['Let professionals find you', 'Switch on “Let professionals find me” and they can offer you a referral first.', 'Find candidates yourself', 'Search job seekers who match your skills and offer a referral.'],
  ['Build your profile in minutes', 'Fill it from your resume (PDF or Word) or from your LinkedIn profile.', 'One account, both sides', 'Give referrals and look for your own next role from the same profile.'],
]
const trio = (t, items) => `<div class="card"><h3>${t}</h3><dl>${items.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div>`
const shot = (name, alt, cap, eager) => `<figure class="shot"><picture><source media="(max-width: 640px)" srcset="shots/${name}-mobile.webp" width="780" height="1360"><img src="shots/${name}.webp" width="2560" height="1600" alt="${alt}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}></picture><figcaption>${cap}</figcaption></figure>`
const faq = [
  ['Is DirectRefer free for job seekers?', 'Yes. Creating an account, browsing professionals, and sending referral requests are completely free.'],
  ['What happens after I send a referral request?', 'The professional receives your request with your note and resume. They can accept, pass, or message you back. You see the status change as your request moves forward.'],
  ['How is this different from LinkedIn?', 'DirectRefer lists professionals who are open to referrals, shows who has verified their employer, and gives every request a clear status, so you are not sending cold messages.'],
  ['Are referrals guaranteed?', 'No. A referral is an opportunity to be considered, not a guarantee of a job or interview. Professionals participate voluntarily and within their employer policies.'],
]
const landing = head('DirectRefer landing page preview', 'landing-d.css') + `<header class="top"><div class="in">
  <a class="brand" href="landing-d.html" aria-label="DirectRefer home">${logo}</a>
  <nav class="top__links" aria-label="Main"><ul>${li(links)}</ul></nav>
  <div class="top__end"><a class="top__in" href="/login">Sign in</a><a class="btn" href="/login?mode=signup">Create account</a>
  <details class="menu"><summary aria-label="Menu">${I('Menu')}</summary><ul>${li([...links, ['/login', 'Sign in']])}</ul></details></div>
</div></header>
<main>
<section class="hero"><div class="in">
  <div class="hero__row">
    <h1>Get referred by someone who works there.</h1>
    <div>
      <p>Find an employee at the company you want, send one short request, and track it until you hear back.</p>
      <form class="find" role="search" action="/app/professionals">${I('Search')}<input type="search" name="q" placeholder="Company you want to join" aria-label="Company you want to join" autocomplete="off" enterkeyhint="search"><button class="btn" type="submit">Find<span>professionals</span></button></form>
      <p class="terms">Free for job seekers. Or <a href="/referral-jobs">browse referral jobs</a>.</p>
    </div>
  </div>
  ${shot('looking', 'The DirectRefer dashboard: a referral at the Referred stage with Mark as applied as the next step, and a list of four requests with their progress.', 'Your dashboard, shown with sample data.', true)}
</div></section>

<section class="sec" id="how-it-works"><div class="in">
  <h2>Five stages, and you can see every one</h2>
  <p class="sub">You ask a person. They decide. You always know whose turn it is.</p>
  <ol class="path">
    <li class="you"><h3>Sent</h3><small>You</small><p>You send your resume, a short note and the job link or Job ID.</p></li>
    <li><h3>In review</h3><small>The professional</small><p>An employee reads your request. We remind them before it expires.</p></li>
    <li><h3>Accepted</h3><small>The professional</small><p>They accept, or decline with a reason you can learn from.</p></li>
    <li><h3>Referred</h3><small>The professional</small><p>They submit your referral inside their company.</p></li>
    <li class="you"><h3>Applied</h3><small>You</small><p>You apply on the company site, then mark it as applied.</p></li>
  </ol>
  <p class="after">A request with no reply closes after 14 days, and you can then ask someone else.</p>
</div></section>

<section class="sec"><div class="in duo">
  <div><h2>Everything a professional needs to decide</h2><p class="sub">Each request arrives with the resume, a note and the job. They accept or decline in one place, up to the monthly limit they set.</p></div>
  ${shot('referring', 'The professional view: two requests waiting with Accept and Decline, one accepted referral ready to submit, and the monthly limit.', 'The professional’s view, shown with sample data.')}
</div></section>

<section class="sec" id="features"><div class="in">
  <h2>One free account, both sides</h2>
  <p class="sub">Every feature below is live now.</p>
  <div class="card ledger">
    <div><div><h3>Get a referral</h3><p>Ask the right person, and always know where your request stands.</p></div><div><h3>Give a referral</h3><p>Refer people you would vouch for, on your own terms. Your referral bonus stays yours.</p></div></div>
    ${pairs.map(([a, b, c, d]) => `<div><div data-side="Get a referral"><h4>${a}</h4><p>${b}</p></div><div data-side="Give a referral"><h4>${c}</h4><p>${d}</p></div></div>`).join('\n    ')}
  </div>
  <div class="trio">
    ${trio('More for job seekers', [['Browse referral jobs', 'See open roles, how well your skills match, and answer a few screening questions when a job asks for them.'], ['No one at your company yet?', 'Ask for a referrer at that company with one tap, so we know where people are needed.']])}
    ${trio('For recruiters', [['Post jobs', 'Add a role with its details and your own screening questions.'], ['Search talent', 'Find job seekers by skill, role and location.'], ['Run your pipeline', 'Move applicants across a simple board, from applied to hired.']])}
    ${trio('For everyone', [['Messages', 'Talk inside DirectRefer once you are connected.'], ['Notifications', 'In the app and by email when something changes.'], ['Share links', 'Share your profile or a job with one link.'], ['Works like an app', 'Add it to your phone home screen.']])}
  </div>
</div></section>

<section class="grey" id="trust"><div class="in side-head">
  <h2 style="font-size:clamp(1.875rem,1.4rem + 1.7vw,2.75rem);line-height:1.08;letter-spacing:-.032em">Rules that keep both sides safe</h2>
  <ul class="rules">
    <li>${I('BadgeCheck')}<h3>Verified professionals</h3><p>Professionals verify their employer with a code sent to their work email before earning a verified badge.</p></li>
    <li>${I('Gauge')}<h3>Request limits</h3><p>Candidates can hold up to 5 active requests. No spam, no unlimited messages.</p></li>
    <li>${I('Lock')}<h3>Private contacts</h3><p>Contact details are hidden until a request is accepted. No cold outreach to inboxes.</p></li>
    <li>${I('Scale')}<h3>Honest outcomes</h3><p>A referral is an opportunity, not a guarantee. No fabricated jobs, users, or success stories.</p></li>
  </ul>
</div></section>

<section class="sec"><div class="in">
  <h2>Why not just use LinkedIn?</h2>
  <p class="sub">LinkedIn is great for networking. When you need a referral, it has three gaps.</p>
  <table class="card vs"><thead><tr><td></td><th scope="col">LinkedIn</th><th scope="col" class="us">DirectRefer</th></tr></thead><tbody>
    <tr><th scope="row">You don’t know who refers</th><td data-col="LinkedIn">Finding someone who can actually refer you at a specific company means scrolling through endless profiles.</td><td data-col="DirectRefer" class="us">See who is verified, available and accepting referral requests, filtered by company and role.</td></tr>
    <tr><th scope="row">No verification layer</th><td data-col="LinkedIn">Anyone can claim to work anywhere. You can’t tell real insiders from people who just updated their headline.</td><td data-col="DirectRefer" class="us">Professionals verify their employer with a code sent to their work email. The badge appears only after they do.</td></tr>
    <tr><th scope="row">Cold DMs get ignored</th><td data-col="LinkedIn">Cold messages are easy to miss, and a referral ask looks like every other message.</td><td data-col="DirectRefer" class="us">Requests are structured and include your resume and note. Professionals set a limit, so each one gets attention.</td></tr>
  </tbody></table>
</div></section>

<section class="sec"><div class="in side-head">
  <h2>Questions people ask first</h2>
  <div class="faq">${faq.map(([a, b], i) => `<details${i ? '' : ' open'}><summary>${a}${I('ChevronDown')}</summary><p>${b}</p></details>`).join('')}</div>
</div></section>

<section class="end"><div class="in">
  <div><h2>Don’t just apply. Get referred.</h2><p>Your next role can start with one introduction.</p></div>
  <div class="acts"><a class="btn" href="/login?mode=signup">Find a professional</a><a class="btn btn--line" href="/referral-jobs">Browse referral jobs</a></div>
</div></section>
</main>
<footer class="foot"><div class="in">
  <div class="foot__top"><div><a class="brand" href="landing-d.html" aria-label="DirectRefer home">${logo}</a><p>Ask for the referral, without the awkward cold DM.</p></div>
  <nav aria-label="Footer">
    <div><h3>Product</h3><ul>${li([['/app/professionals', 'Browse professionals'], ['/referral-jobs', 'Referral jobs'], ['/guides', 'Guides']])}</ul></div>
    <div><h3>Company</h3><ul>${li([['/about', 'About us'], ['/contact', 'Contact'], ['https://linkedin.com/in/direct-refer', 'LinkedIn'], ['https://x.com/directrefer', 'X']])}</ul></div>
    <div><h3>Support</h3><ul>${li([['/help', 'Help centre'], ['/login', 'Sign in']])}</ul></div>
    <div><h3>Legal</h3><ul>${li([['/privacy', 'Privacy policy'], ['/terms', 'Terms of service'], ['/cookies', 'Cookie policy']])}</ul></div>
  </nav></div>
  <p class="legal">© 2027 DirectRefer, founded by Ayush Malpani, India. Write to <a href="mailto:support@directrefer.in">support@directrefer.in</a>. Made with care in India.</p>
</div></footer>
</body></html>
`
writeFileSync(path.join(here, 'dashboard.html'), dash)
writeFileSync(path.join(here, 'landing-d.html'), landing)

/* ---------- captures ---------- */
const url = (f) => pathToFileURL(path.join(here, f)).href
mkdirSync(path.join(here, 'shots'), { recursive: true })
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ channel: 'chrome' })
const open = async (f, w, h, dpr = 1) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, reducedMotion: 'reduce' })
  p.on('pageerror', (e) => console.log('PAGE ERROR', f, e.message))
  await p.goto(f.startsWith('file') ? f : url(f.split('?')[0]) + (f.includes('?') ? '?' + f.split('?')[1] : ''))
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(300)
  return p
}
const conv = await b.newPage()
const webp = async (png, file) => {
  const d = await conv.evaluate(async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', .86) }, png.toString('base64'))
  const buf = Buffer.from(d.split(',')[1], 'base64'); writeFileSync(path.join(here, 'shots', file), buf); console.log(file, Math.round(buf.length / 1024) + 'KB')
}
await Promise.all(['looking', 'referring'].flatMap((v) => [[1280, 800, ''], [390, 680, '-mobile']].map(async ([w, h, x]) => {
  const p = await open(`dashboard.html?view=${v}`, w, h, 2); await webp(await p.screenshot(), `${v}${x}.webp`); await p.close()
})))
const jobs = []
for (const [n, w, h] of [['desktop', 1440, 900], ['tablet', 820, 1180], ['mobile', 390, 844]]) {
  jobs.push([`landing-${n}`, 'landing-d.html', w, h], [`dashboard-${n}`, 'dashboard.html', w, h], [`dashboard-referring-${n}`, 'dashboard.html?view=referring', w, h])
}
for (const s of ['loading', 'empty', 'error']) jobs.push([`dashboard-state-${s}`, `dashboard.html?state=${s}`, 1440, 900])
const work = async () => { for (let job; (job = jobs.shift());) {
  const [n, f, w, h] = job
  const p = await open(f, w, h)
  if (n.startsWith('landing') || n === 'dashboard-desktop') await p.screenshot({ path: `${out}/${n}-top.png` })
  await p.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; await i.decode().catch(() => {}) } })
  await p.screenshot({ path: `${out}/${n}-full.png`, fullPage: true })
  const r = await p.evaluate(() => {
    const de = document.documentElement
    const over = [...document.querySelectorAll('.card, .next, .row, section')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > de.clientWidth + 1 }).length
    const small = [...document.querySelectorAll('a,button,summary,input')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.height < 24 }).length
    return `${de.scrollWidth}/${de.clientWidth} height ${de.scrollHeight} tapsUnder24 ${small} pastEdge ${over}`
  })
  console.log(n, r)
  await p.close()
} }
await Promise.all([work(), work(), work(), work()])
const t = await open('landing-d.html', 1440, 900)
await t.locator('.path').scrollIntoViewIfNeeded(); await t.waitForTimeout(300)
await t.screenshot({ path: `${out}/landing-desktop-stages.png` })
await t.close()
await b.close()
