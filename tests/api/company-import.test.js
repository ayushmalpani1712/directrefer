import { describe, it, expect } from 'vitest';
import { decodeText, extractCompanyDetails, fetchHomepage, isPublicAddress, matchKnownCompany, normalizeWebsite } from '../../api/_shared/companyImport.js';

describe('normalizeWebsite', () => {
  it('accepts a bare domain and reads only the home page over https', () => {
    expect(normalizeWebsite(' Acme.com/careers?x=1 ')).toEqual({ ok: true, host: 'acme.com', url: 'https://acme.com/', display: 'acme.com' });
    expect(normalizeWebsite('http://www.acme.co.in')).toMatchObject({ ok: true, url: 'https://www.acme.co.in/', display: 'acme.co.in' });
  });

  it.each(['', 'localhost', 'http://127.0.0.1', 'https://[::1]/', 'ftp://acme.com', 'https://user:pw@acme.com', 'https://acme.com:8080', 'acme.com:8080', 'intranet.local', 'acme', 'javascript:alert(1)', 'https://169.254.169.254/latest', 'two words.com', `${'a'.repeat(201)}.com`])('rejects %s', (bad) => {
    expect(normalizeWebsite(bad).ok).toBe(false);
  });
});

describe('isPublicAddress', () => {
  it.each(['10.1.2.3', '127.0.0.1', '169.254.169.254', '172.16.0.9', '192.168.1.1', '100.64.0.1', '0.0.0.0', '::1', 'fe80::1', 'fd00::1', '::ffff:10.0.0.1', '::ffff:7f00:1', 'not-an-ip'])('blocks %s', (ip) => {
    expect(isPublicAddress(ip)).toBe(false);
  });
  it.each(['93.184.216.34', '8.8.8.8', '2606:4700:4700::1111', '::ffff:8.8.8.8'])('allows %s', (ip) => {
    expect(isPublicAddress(ip)).toBe(true);
  });
});

describe('extractCompanyDetails', () => {
  it('prefers the site name and the description tag', () => {
    const html = `<html><head><title>Home | Northwind Labs - Payments for shops</title>
      <meta property="og:site_name" content="Northwind Labs">
      <meta name="description" content="Northwind Labs builds payment tools for small shops &amp; caf&#233;s across India.">
      </head><body><script>alert(1)</script></body></html>`;
    expect(extractCompanyDetails(html)).toEqual({ name: 'Northwind Labs', description: 'Northwind Labs builds payment tools for small shops & cafés across India.' });
  });

  it('falls back to the shortest useful part of the title', () => {
    expect(extractCompanyDetails('<title>Welcome | Northwind Labs | Payment tools for small shops</title>').name).toBe('Northwind Labs');
  });

  it('returns nothing for a blocked or empty page', () => {
    expect(extractCompanyDetails('<title>Just a moment...</title><meta name="description" content="Checking your browser before accessing the site.">')).toEqual({ name: '', description: '' });
    expect(extractCompanyDetails('')).toEqual({ name: '', description: '' });
  });

  it('strips markup so nothing unsafe reaches the profile', () => {
    const out = extractCompanyDetails('<meta name="description" content="Good tools &lt;script&gt;x&lt;/script&gt; &#60;b&#62; for every team that ships.">');
    expect(out.description).not.toMatch(/[<>]/);
    expect(out.description).toContain('for every team that ships.');
  });

  it('cuts a long description at a sentence', () => {
    const out = decodeText('A sentence here. '.repeat(60), 100);
    expect(out.length).toBeLessThanOrEqual(100);
    expect(out.endsWith('.')).toBe(true);
  });
});

describe('fetchHomepage', () => {
  const page = { status: 200, contentType: 'text/html; charset=utf-8', body: '<title>Northwind</title>', location: '' };
  const pub = async () => [{ address: '93.184.216.34', family: 4 }];

  it('reads a public page', async () => {
    const out = await fetchHomepage('https://northwind.com/', { resolve: pub, request: async () => page });
    expect(out).toEqual({ ok: true, html: '<title>Northwind</title>' });
  });

  it('refuses a domain that points at a private address, without connecting', async () => {
    let called = false;
    const out = await fetchHomepage('https://northwind.com/', { resolve: async () => [{ address: '10.0.0.5', family: 4 }], request: async () => { called = true; return page; } });
    expect(out).toEqual({ ok: false, reason: 'blocked' });
    expect(called).toBe(false);
  });

  it('refuses when any resolved address is private', async () => {
    const out = await fetchHomepage('https://northwind.com/', { resolve: async () => [{ address: '93.184.216.34', family: 4 }, { address: '127.0.0.1', family: 4 }], request: async () => page });
    expect(out.reason).toBe('blocked');
  });

  it('checks every redirect and refuses one to a number address or plain http', async () => {
    const toMeta = async () => ({ status: 302, location: 'https://169.254.169.254/latest', contentType: '', body: '' });
    expect((await fetchHomepage('https://northwind.com/', { resolve: pub, request: toMeta })).reason).toBe('blocked');
    const toHttp = async () => ({ status: 301, location: 'http://northwind.com/', contentType: '', body: '' });
    expect((await fetchHomepage('https://northwind.com/', { resolve: pub, request: toHttp })).reason).toBe('blocked');
  });

  it('follows a redirect to another public host and stops after too many', async () => {
    let n = 0;
    const once = async ({ host }) => (host === 'northwind.com' ? { status: 301, location: 'https://www.northwind.com/', contentType: '', body: '' } : page);
    expect((await fetchHomepage('https://northwind.com/', { resolve: pub, request: once })).ok).toBe(true);
    const loop = async () => { n += 1; return { status: 302, location: 'https://northwind.com/again', contentType: '', body: '' }; };
    expect((await fetchHomepage('https://northwind.com/', { resolve: pub, request: loop })).ok).toBe(false);
    expect(n).toBe(4);
  });

  it('reports pages that are not html, refuse, time out or do not resolve', async () => {
    expect((await fetchHomepage('https://northwind.com/', { resolve: pub, request: async () => ({ ...page, contentType: 'application/pdf' }) })).reason).toBe('not_html');
    expect((await fetchHomepage('https://northwind.com/', { resolve: pub, request: async () => ({ ...page, status: 403 }) })).reason).toBe('refused');
    expect((await fetchHomepage('https://northwind.com/', { resolve: pub, request: async () => { throw new Error('timeout'); } })).reason).toBe('timeout');
    expect((await fetchHomepage('https://northwind.com/', { resolve: async () => { throw new Error('ENOTFOUND'); }, request: async () => page })).reason).toBe('not_found');
  });
});

describe('matchKnownCompany', () => {
  const list = [{ name: 'Adobe', website: 'https://adobe.com', size: '1000+' }, { name: 'Accenture', website: null }];
  it('matches by website first, then by exact name', () => {
    expect(matchKnownCompany(list, { host: 'www.adobe.com', name: '' })?.name).toBe('Adobe');
    expect(matchKnownCompany(list, { host: 'accenture.in', name: ' accenture ' })?.name).toBe('Accenture');
    expect(matchKnownCompany(list, { host: 'northwind.com', name: 'Northwind' })).toBeNull();
  });
});
