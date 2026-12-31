import { describe, it, expect } from 'vitest';
import { isTestEmail, renderAccountEmail, runWinback, welcomeDecision, winbackEligible } from '../../api/_shared/accountEmail.js';

const NOW = Date.parse('2026-12-20T12:00:00Z');
const SITE = 'https://www.directrefer.in';
const pro = (over = {}) => ({ id: 'u1', role: 'professional', email: 'asha@gmail.com', full_name: 'Asha Rao', status: 'active', is_demo: false, deleted_at: null, created_at: '2026-08-29T10:00:00Z', ...over });

describe('welcomeDecision', () => {
  const fresh = pro({ created_at: '2026-12-19T10:00:00Z' });
  it('sends only when the switch is on', () => {
    expect(welcomeDecision({ enabled: false, user: fresh, now: NOW })).toMatchObject({ ok: false, status: 204 });
    expect(welcomeDecision({ enabled: null, user: fresh, now: NOW })).toMatchObject({ ok: false, status: 204 });
    expect(welcomeDecision({ enabled: 'true', user: fresh, now: NOW })).toMatchObject({ ok: false, status: 204 });
    expect(welcomeDecision({ enabled: true, user: fresh, now: NOW })).toEqual({ ok: true, recipientId: 'u1', dedupeKey: 'welcome:u1' });
  });
  it('skips other roles, old accounts and test accounts', () => {
    expect(welcomeDecision({ enabled: true, user: pro({ role: 'job_seeker', created_at: fresh.created_at }), now: NOW }).status).toBe(403);
    expect(welcomeDecision({ enabled: true, user: pro(), now: NOW }).status).toBe(409);
    expect(welcomeDecision({ enabled: true, user: { ...fresh, email: 'e2e-pro@directrefer.test' }, now: NOW }).status).toBe(204);
  });
});

describe('winbackEligible', () => {
  it('takes real professionals with no company or job title who joined over a week ago', () => {
    expect(winbackEligible({ user: pro(), profile: null, now: NOW })).toBe(true);
    expect(winbackEligible({ user: pro(), profile: { company_name: 'Acme', job_title: ' ' }, now: NOW })).toBe(true);
  });
  it('leaves out listed profiles, new, deleted, demo and test accounts', () => {
    expect(winbackEligible({ user: pro(), profile: { company_name: 'Acme', job_title: 'Engineer' }, now: NOW })).toBe(false);
    expect(winbackEligible({ user: pro({ created_at: '2026-12-18T10:00:00Z' }), profile: null, now: NOW })).toBe(false);
    expect(winbackEligible({ user: pro({ deleted_at: '2026-10-01' }), profile: null, now: NOW })).toBe(false);
    expect(winbackEligible({ user: pro({ is_demo: true }), profile: null, now: NOW })).toBe(false);
    expect(winbackEligible({ user: pro({ email: 'diag@directrefer.test' }), profile: null, now: NOW })).toBe(false);
    expect(isTestEmail('someone@example.com')).toBe(true);
  });
  it('takes a job seeker account that started a referrer profile and left it unfinished', () => {
    const member = pro({ role: 'job_seeker' });
    expect(winbackEligible({ user: member, profile: { company_name: '', job_title: '', updated_at: '2026-12-01T10:00:00Z' }, now: NOW })).toBe(true);
    expect(winbackEligible({ user: member, profile: null, now: NOW })).toBe(false);
    expect(winbackEligible({ user: member, profile: { company_name: 'Acme', job_title: 'Engineer' }, now: NOW })).toBe(false);
    expect(winbackEligible({ user: pro({ role: 'admin' }), profile: { company_name: '', job_title: '' }, now: NOW })).toBe(false);
  });
  it('waits a week after the referrer profile was last changed', () => {
    const member = pro({ role: 'job_seeker' });
    expect(winbackEligible({ user: member, profile: { company_name: '', job_title: '', updated_at: '2026-12-18T10:00:00Z' }, now: NOW })).toBe(false);
    expect(winbackEligible({ user: member, profile: { company_name: '', job_title: '', updated_at: '2026-12-12T10:00:00Z' }, now: NOW })).toBe(true);
    expect(winbackEligible({ user: member, profile: { company_name: '', job_title: '', deleted_at: '2026-12-01T10:00:00Z' }, now: NOW })).toBe(false);
  });
});

describe('renderAccountEmail', () => {
  it('uses the real request counts in the win-back email', () => {
    const mail = renderAccountEmail({ template: 'professional_winback', name: 'Asha', asked: 5, waiting: 3, createdAt: '2026-08-29T10:00:00Z', siteUrl: SITE });
    expect(mail.subject).toBe('5 job seekers asked you for a referral on DirectRefer');
    expect(mail.text).toContain('You joined DirectRefer in August 2026. Since then 5 job seekers have asked you for a referral. 3 requests are still waiting for your reply.');
    expect(mail.text).toContain(`${SITE}/app/profile?section=work&utm_source=email&utm_campaign=winback`);
    expect(mail.text).toContain('one-time email');
  });
  it('says nothing about requests when there were none', () => {
    const mail = renderAccountEmail({ template: 'professional_winback', name: '', asked: 0, waiting: 0, createdAt: '2026-09-03T10:00:00Z', siteUrl: SITE });
    expect(mail.subject).toBe('Two details and your DirectRefer referrer profile is ready');
    expect(mail.text).toContain('Hi there,');
    expect(mail.text).not.toContain('asked you');
    expect(mail.text).toContain('Thank you for offering to refer people on DirectRefer.');
  });
  it('names Smart fill and says the profile is hidden, not deleted', () => {
    const mail = renderAccountEmail({ template: 'professional_winback', name: 'Asha', asked: 0, waiting: 0, createdAt: '2026-09-03T10:00:00Z', siteUrl: SITE });
    expect(mail.text).toContain('it stays hidden from the list');
    expect(mail.text).toContain('Nothing has been deleted.');
    expect(mail.text).toContain('Smart fill');
    expect(mail.text).toContain('Import from resume or LinkedIn');
    expect(mail.html).toContain('We will not send it again.');
  });
  it('uses singular wording for one request', () => {
    const mail = renderAccountEmail({ template: 'professional_winback', name: 'Asha', asked: 1, waiting: 1, createdAt: '2026-08-29T10:00:00Z', siteUrl: SITE });
    expect(mail.text).toContain('1 job seeker has asked you for a referral. 1 request is still waiting');
  });
  it('escapes names in the html and has an unsubscribe path', () => {
    const mail = renderAccountEmail({ template: 'professional_welcome', name: '<b>x</b>', siteUrl: SITE });
    expect(mail.html).not.toContain('<b>x</b>');
    expect(mail.html).toContain('/settings?tab=notifications');
    expect(mail.subject).toBe('Welcome to DirectRefer');
  });
});

describe('runWinback', () => {
  const people = () => [
    { user: pro({ id: 'a', email: 'a@gmail.com', full_name: 'Asha Rao' }), profile: null, asked: 5, waiting: 3 },
    { user: pro({ id: 'b', email: 'b@gmail.com', full_name: 'Bala K' }), profile: null, asked: 0, waiting: 0 },
    { user: pro({ id: 'c', email: 'c@gmail.com', full_name: 'Chitra' }), profile: { company_name: 'Acme', job_title: 'Engineer' }, asked: 1, waiting: 0 },
    { user: pro({ id: 'd', email: 'e2e@directrefer.test' }), profile: null, asked: 7, waiting: 0 },
    { user: pro({ id: 'e', email: 'e@gmail.com', full_name: 'Esha' }), profile: null, asked: 2, waiting: 1 },
  ];
  const makeStore = ({ claimed = [], optOut = [] } = {}) => {
    const log = new Map(claimed.map((k) => [k, { status: 'sent' }]));
    return {
      log,
      listProfessionals: async () => people(),
      claimedKeys: async (keys) => new Set(keys.filter((k) => log.has(k) && log.get(k).status !== 'failed')),
      claimLog: async (row) => {
        if (log.has(row.dedupe_key) && log.get(row.dedupe_key).status !== 'failed') return null;
        log.set(row.dedupe_key, { status: 'pending' });
        return row.dedupe_key;
      },
      settleLog: async (id, patch) => { log.set(id, patch); },
      getEmailPrefs: async (id) => (optOut.includes(id) ? [{ type: 'all_email', channel: 'email', enabled: false }] : []),
    };
  };
  const admin = { id: 'adm', email: 'owner@gmail.com', full_name: 'Owner Person', role: 'admin' };

  it('previews without sending and shows no email addresses', async () => {
    const sent = [];
    const out = await runWinback({ mode: 'preview', store: makeStore(), sendMail: async (m) => { sent.push(m); return { ok: true }; }, admin, siteUrl: SITE, now: NOW });
    expect(sent).toEqual([]);
    expect(out.eligible).toBe(3);
    expect(out.recipients).toEqual([{ name: 'Asha', asked: 5, waiting: 3 }, { name: 'Bala', asked: 0, waiting: 0 }, { name: 'Esha', asked: 2, waiting: 1 }]);
    expect(JSON.stringify(out)).not.toContain('@gmail.com');
  });

  it('sends a test only to the admin and records nothing', async () => {
    const sent = [];
    const store = makeStore();
    const out = await runWinback({ mode: 'test', store, sendMail: async (m) => { sent.push(m); return { ok: true }; }, admin, siteUrl: SITE, now: NOW });
    expect(out).toEqual({ sent: 1, failed: 0 });
    expect(sent.map((m) => m.to)).toEqual(['owner@gmail.com']);
    expect(sent[0].subject.startsWith('[Test] ')).toBe(true);
    expect(store.log.size).toBe(0);
  });

  it('sends once to each eligible person and never twice', async () => {
    const sent = [];
    const store = makeStore({ optOut: ['b'] });
    const sendMail = async (m) => { sent.push(m.to); return { ok: true, id: 'x' }; };
    const first = await runWinback({ mode: 'send', store, sendMail, admin, siteUrl: SITE, now: NOW });
    expect(first).toEqual({ sent: 2, skipped: 1, failed: 0 });
    expect(sent).toEqual(['a@gmail.com', 'e@gmail.com']);
    const second = await runWinback({ mode: 'send', store, sendMail, admin, siteUrl: SITE, now: NOW });
    expect(second).toEqual({ sent: 0, skipped: 0, failed: 0 });
    expect(sent.length).toBe(2);
  });

  it('still sends to someone who only has announcement emails off', async () => {
    const sent = [];
    const store = makeStore();
    store.getEmailPrefs = async () => [{ type: 'product_announcement', channel: 'email', enabled: false }];
    const out = await runWinback({ mode: 'send', store, sendMail: async (m) => { sent.push(m); return { ok: true, id: 'x' }; }, admin, siteUrl: SITE, now: NOW });
    expect(out.skipped).toBe(0);
    expect(out.sent).toBe(sent.length);
    expect(sent.length).toBeGreaterThan(0);
    expect(sent[0].text).toContain('one-time email');
    expect(sent[0].text).not.toContain('Turn these emails off');
  });

  it('counts a provider failure and leaves that person open for another try', async () => {
    const store = makeStore({ claimed: ['winback:b', 'winback:e'] });
    const out = await runWinback({ mode: 'send', store, sendMail: async () => ({ ok: false }), admin, siteUrl: SITE, now: NOW });
    expect(out).toEqual({ sent: 0, skipped: 0, failed: 1 });
    expect(store.log.get('winback:a')).toEqual({ status: 'failed' });
    const retry = await runWinback({ mode: 'preview', store, sendMail: null, admin, siteUrl: SITE, now: NOW });
    expect(retry.eligible).toBe(1);
  });
});
