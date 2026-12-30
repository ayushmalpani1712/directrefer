const DOMAIN = /^(?=.{4,100}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;
const IMAGE_TYPES = new Set(['image/png', 'image/x-icon', 'image/vnd.microsoft.icon', 'image/jpeg', 'image/webp', 'image/gif']);

export const MAX_LOGO_BYTES = 200_000;
export const MAX_SUGGESTIONS = 6;

export function cleanDomain(input) {
  if (typeof input !== 'string') return null;
  let value = input.trim().toLowerCase();
  if (!value || value.length > 300) return null;
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/^[^@/]*@/, '');
  value = value.split(/[/?#:]/)[0].replace(/^www\./, '').replace(/\.$/, '');
  return DOMAIN.test(value) ? value : null;
}

export function cleanQuery(input) {
  if (typeof input !== 'string') return null;
  const value = input.replace(/\s+/g, ' ').trim().slice(0, 60);
  return value.length >= 2 ? value : null;
}

export function cleanSuggestions(payload) {
  if (!Array.isArray(payload)) return [];
  const seen = new Set();
  const out = [];
  for (const row of payload) {
    const name = typeof row?.name === 'string' ? row.name.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
    const domain = cleanDomain(row?.domain);
    if (!name || !domain || seen.has(domain)) continue;
    seen.add(domain);
    out.push({ name, domain });
    if (out.length >= MAX_SUGGESTIONS) break;
  }
  return out;
}

export function logoSources(domain) {
  const hosts = domain.startsWith('www.') ? [domain] : [domain, `www.${domain}`];
  return [
    ...hosts.map((h) => `https://www.google.com/s2/favicons?domain=${encodeURIComponent(h)}&sz=128`),
    ...hosts.map((h) => `https://icons.duckduckgo.com/ip3/${encodeURIComponent(h)}.ico`),
  ];
}

export function imageType(contentType) {
  const type = String(contentType || '').split(';')[0].trim().toLowerCase();
  return IMAGE_TYPES.has(type) ? type : null;
}
