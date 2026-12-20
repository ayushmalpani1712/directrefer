import https from 'node:https';
import { lookup } from 'node:dns/promises';
import { handleCors, authenticate, error, success, parseBody, getServiceClient } from './_lib.js';
import { durableLimit } from './_shared/rateLimit.js';
import { MAX_BYTES, extractCompanyDetails, fetchHomepage, matchKnownCompany, normalizeWebsite } from './_shared/companyImport.js';

const MESSAGES = {
  blocked: 'That address cannot be read. Use the public website of the company.',
  not_found: 'We could not find that website. Check the address.',
  timeout: 'The website took too long to answer. Try again or type the details in.',
  unreachable: 'The website did not answer. Try again or type the details in.',
  refused: 'The website did not let us read it. Type the details in instead.',
  not_html: 'That address is not a web page.',
};

function resolve(host) {
  return lookup(host, { all: true, verbatim: true });
}

function request({ host, path, address, timeoutMs }) {
  return new Promise((done, fail) => {
    const req = https.request({
      host,
      servername: host,
      port: 443,
      path: path || '/',
      method: 'GET',
      lookup: (_h, opts, cb) => (opts?.all ? cb(null, [address]) : cb(null, address.address, address.family)),
      headers: { 'User-Agent': 'DirectReferCompanyImport/1.0', Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en' },
      timeout: timeoutMs,
    }, (res) => {
      const status = res.statusCode ?? 0;
      const contentType = String(res.headers['content-type'] ?? '');
      const location = res.headers.location ? String(res.headers.location) : '';
      if (status >= 300 && status < 400) {
        res.resume();
        done({ status, location, contentType, body: '' });
        return;
      }
      const chunks = [];
      let size = 0;
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        done({ status, location, contentType, body: Buffer.concat(chunks).toString('utf8') });
      };
      res.on('data', (chunk) => {
        if (finished) return;
        size += chunk.length;
        if (size > MAX_BYTES) {
          chunks.push(chunk.subarray(0, chunk.length - (size - MAX_BYTES)));
          finish();
          res.destroy();
          return;
        }
        chunks.push(chunk);
      });
      res.on('end', finish);
      res.on('error', () => (finished ? undefined : fail(new Error('unreachable'))));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', (err) => fail(err));
    req.end();
  });
}

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (req.method !== 'POST') return error(res, 'Method not allowed', 405);

  const auth = await authenticate(req);
  if (auth.error) return error(res, auth.error, auth.status);
  if (!['recruiter', 'admin'].includes(auth.profile.role)) return error(res, 'Only recruiters can import company details', 403);

  let body;
  try {
    body = req.body && typeof req.body === 'object' ? req.body : await parseBody(req);
  } catch {
    return error(res, 'Invalid JSON body', 400);
  }
  const site = normalizeWebsite(body?.website);
  if (!site.ok) return error(res, site.reason, 400);

  const db = getServiceClient();
  const limit = await durableLimit(db, 'company-import', auth.user.id, 10, 3_600_000);
  if (limit.allowed === false) return error(res, 'Too many tries. Wait an hour, or type the details in.', 429);

  const [page, companies] = await Promise.all([
    fetchHomepage(site.url, { resolve, request }),
    db.from('companies').select('name, website, size, industry, headquarters').is('deleted_at', null).limit(500).then((r) => r.data ?? [], () => []),
  ]);
  const found = page.ok ? extractCompanyDetails(page.html) : { name: '', description: '' };
  const typedName = typeof body?.name === 'string' ? body.name.slice(0, 120) : '';
  const known = matchKnownCompany(companies, { host: site.display, name: found.name || typedName });
  if (!page.ok && !known) return error(res, MESSAGES[page.reason] ?? MESSAGES.unreachable, page.reason === 'blocked' ? 400 : 422);
  if (!found.name && !found.description && !known) return error(res, 'The website has no company description we can read. Type the details in instead.', 422);

  return success(res, {
    website: site.display,
    name: known?.name || found.name,
    description: found.description,
    size: known?.size ?? '',
    headquarters: known?.headquarters ?? '',
    from_saved: Boolean(known),
    read_website: page.ok,
  });
}
