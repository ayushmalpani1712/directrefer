import { BlockList, isIP } from 'node:net';

export const MAX_BYTES = 400_000;
export const MAX_REDIRECTS = 3;
export const TIMEOUT_MS = 6000;

const BLOCKED_SUFFIXES = ['.local', '.localhost', '.internal', '.intranet', '.lan', '.home', '.corp', '.test', '.example', '.invalid', '.onion'];

const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked.addSubnet(net, bits, 'ipv4');
for (const [net, bits] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96], ['100::', 64], ['2001:db8::', 32], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
]) blocked.addSubnet(net, bits, 'ipv6');

export function isPublicAddress(address) {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, 'ipv4');
  if (family !== 6) return false;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return !blocked.check(mapped[1], 'ipv4');
  if (/^::ffff:/i.test(address)) return false;
  return !blocked.check(address, 'ipv6');
}

export function normalizeWebsite(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return { ok: false, reason: 'Enter the company website first.' };
  if (raw.length > 200 || /\s/.test(raw)) return { ok: false, reason: 'That does not look like a website address.' };
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^[a-z0-9.-]+:\d+(\/|$)/i.test(raw) ? raw : `https://${raw}`;
  let url;
  try {
    url = new URL(withScheme);
  } catch {
    return { ok: false, reason: 'That does not look like a website address.' };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { ok: false, reason: 'Only web addresses can be read.' };
  if (url.username || url.password) return { ok: false, reason: 'Remove the sign-in details from the address.' };
  if (url.port && url.port !== '443') return { ok: false, reason: 'Only standard web addresses can be read.' };
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (isIP(host) || host.includes(':') || host.startsWith('[')) return { ok: false, reason: 'Use the company domain, not a number address.' };
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}$/.test(host)) return { ok: false, reason: 'That does not look like a website address.' };
  if (BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) return { ok: false, reason: 'That address is not a public website.' };
  return { ok: true, host, url: `https://${host}/`, display: host.replace(/^www\./, '') };
}

const ENTITIES = { amp: '&', lt: ' ', gt: ' ', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', hellip: '...', reg: '', trade: '', copy: '' };

function safeChar(code) {
  if (!Number.isFinite(code) || code < 32 || code === 60 || code === 62 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return ' ';
  return String.fromCodePoint(code);
}

export function decodeText(value, max) {
  const text = String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x([0-9a-f]{1,6});/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d{1,7});/g, (_, d) => safeChar(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, (_, name) => (name.toLowerCase() in ENTITIES ? ENTITIES[name.toLowerCase()] : ' '))
    .replace(/[<>]/g, ' ')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '));
  if (stop > max * 0.5) return cut.slice(0, stop + 1);
  const space = cut.lastIndexOf(' ');
  return `${cut.slice(0, space > 0 ? space : max)}...`;
}

function metaContent(html, key) {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    const name = /\b(?:name|property)\s*=\s*["']?([^"'\s>]+)/i.exec(tag)?.[1]?.toLowerCase();
    if (name !== key) continue;
    const content = /\bcontent\s*=\s*"([^"]*)"/i.exec(tag)?.[1] ?? /\bcontent\s*=\s*'([^']*)'/i.exec(tag)?.[1];
    if (content && content.trim()) return content;
  }
  return '';
}

const GENERIC_TITLE = /^(home|homepage|welcome|index|official (web)?site|untitled|page not found|error)$/i;
const BLOCK_PAGE = /just a moment|access denied|attention required|403 forbidden|404 not found|are you a robot|captcha/i;

function nameFromTitle(title) {
  const parts = title.split(/\s+[|\-:·•]\s+/).map((p) => p.trim()).filter(Boolean);
  const useful = parts.filter((p) => !GENERIC_TITLE.test(p));
  if (useful.length === 0) return '';
  return useful.reduce((best, p) => (p.length < best.length ? p : best), useful[0]);
}

export function extractCompanyDetails(html) {
  const head = String(html ?? '').slice(0, MAX_BYTES);
  const title = decodeText(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1] ?? '', 200);
  if (BLOCK_PAGE.test(title)) return { name: '', description: '' };
  const site = decodeText(metaContent(head, 'og:site_name') || metaContent(head, 'application-name'), 80);
  const name = site && !GENERIC_TITLE.test(site) ? site : decodeText(nameFromTitle(title), 80);
  const description = decodeText(metaContent(head, 'description') || metaContent(head, 'og:description') || metaContent(head, 'twitter:description'), 500);
  return { name: name.length >= 2 ? name : '', description: description.length >= 20 ? description : '' };
}

export async function fetchHomepage(startUrl, { resolve, request, now = () => Date.now() }) {
  const deadline = now() + TIMEOUT_MS;
  let current = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    let target;
    try {
      target = new URL(current);
    } catch {
      return { ok: false, reason: 'unreachable' };
    }
    const check = normalizeWebsite(current);
    if (!check.ok || target.protocol !== 'https:') return { ok: false, reason: 'blocked' };
    let addresses;
    try {
      addresses = await resolve(check.host);
    } catch {
      return { ok: false, reason: 'not_found' };
    }
    if (!addresses.length) return { ok: false, reason: 'not_found' };
    if (!addresses.every((a) => isPublicAddress(a.address))) return { ok: false, reason: 'blocked' };
    const left = deadline - now();
    if (left <= 0) return { ok: false, reason: 'timeout' };
    let response;
    try {
      response = await request({ host: check.host, path: `${target.pathname}${target.search}`, address: addresses[0], timeoutMs: left });
    } catch (err) {
      return { ok: false, reason: err?.message === 'timeout' ? 'timeout' : 'unreachable' };
    }
    if (response.status >= 300 && response.status < 400 && response.location) {
      try {
        current = new URL(response.location, current).toString();
      } catch {
        return { ok: false, reason: 'unreachable' };
      }
      continue;
    }
    if (response.status < 200 || response.status >= 300) return { ok: false, reason: 'refused' };
    if (!/text\/html|application\/xhtml/i.test(response.contentType ?? '')) return { ok: false, reason: 'not_html' };
    return { ok: true, html: response.body };
  }
  return { ok: false, reason: 'unreachable' };
}

function hostOf(website) {
  const n = normalizeWebsite(website);
  return n.ok ? n.display : '';
}

export function matchKnownCompany(companies, { host, name }) {
  const wanted = String(name ?? '').trim().toLowerCase();
  const display = String(host ?? '').replace(/^www\./, '');
  return companies.find((c) => c.website && hostOf(c.website) === display)
    ?? (wanted ? companies.find((c) => String(c.name ?? '').trim().toLowerCase() === wanted) : undefined)
    ?? null;
}
