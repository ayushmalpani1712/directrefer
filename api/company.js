import { authenticate, handleCors, checkRateLimit, getClientIp } from './_lib.js';
import { MAX_LOGO_BYTES, cleanDomain, cleanQuery, cleanSuggestions, imageType, logoSources } from './_shared/companyLookup.js';

const SUGGEST_URL = 'https://autocomplete.clearbit.com/v1/companies/suggest?query=';
const TIMEOUT_MS = 4000;

async function fetchWithTimeout(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { signal: controller.signal, redirect: 'follow', headers: { 'User-Agent': 'DirectReferCompanyLookup/1.0', Accept: '*/*' } });
  } finally {
    clearTimeout(timer);
  }
}

function send(res, status, headers, body) {
  res.writeHead(status, headers);
  res.end(body);
}

function json(res, status, body, cache = 'no-store') {
  send(res, status, { 'Content-Type': 'application/json', 'Cache-Control': cache }, JSON.stringify(body));
}

async function logo(res, rawDomain) {
  const domain = cleanDomain(rawDomain);
  if (!domain) return json(res, 400, { error: 'Bad domain' });
  for (const source of logoSources(domain)) {
    try {
      const upstream = await fetchWithTimeout(source);
      const type = imageType(upstream.headers.get('content-type'));
      if (!upstream.ok || !type) continue;
      const bytes = Buffer.from(await upstream.arrayBuffer());
      if (bytes.length === 0 || bytes.length > MAX_LOGO_BYTES) continue;
      return send(res, 200, {
        'Content-Type': type,
        'Content-Length': String(bytes.length),
        'Cache-Control': 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=604800',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
      }, bytes);
    } catch {
      continue;
    }
  }
  return json(res, 404, { error: 'No logo' }, 'public, max-age=3600, s-maxage=86400');
}

async function suggest(req, res, rawQuery) {
  const auth = await authenticate(req);
  if (auth.error) return json(res, auth.status, { error: auth.error });
  const query = cleanQuery(rawQuery);
  if (!query) return json(res, 200, { companies: [] });
  if (!checkRateLimit(`company-suggest:${auth.user.id}`, 40, 400).allowed) return json(res, 429, { error: 'Too many searches. Wait a moment.' });
  try {
    const upstream = await fetchWithTimeout(SUGGEST_URL + encodeURIComponent(query));
    if (!upstream.ok) return json(res, 200, { companies: [], unavailable: true });
    return json(res, 200, { companies: cleanSuggestions(await upstream.json()) }, 'private, max-age=300');
  } catch {
    return json(res, 200, { companies: [], unavailable: true });
  }
}

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
  const url = new URL(req.url, 'http://localhost');
  if (url.searchParams.has('logo')) {
    if (!checkRateLimit(`company-logo:${getClientIp(req)}`, 120, 2000).allowed) return json(res, 429, { error: 'Too many requests' });
    return logo(res, url.searchParams.get('logo'));
  }
  return suggest(req, res, url.searchParams.get('q'));
}
