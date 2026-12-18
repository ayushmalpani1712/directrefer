const PAGES = {
  403: { title: 'Access denied', text: 'You do not have permission to view this page.' },
  500: { title: 'Something went wrong', text: 'Please try again in a moment.' },
};

function fallbackHtml(code) {
  const page = PAGES[code];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${page.title} | DirectRefer</title></head><body><h1>${page.title}</h1><p>${page.text}</p><p><a href="/">Go to DirectRefer</a></p></body></html>`;
}

export function statusCode(value) {
  return String(value) === '500' ? 500 : 403;
}

export function isAppShell(html) {
  return html.includes('<div id="root"') && html.includes('DirectRefer');
}

export function withNoIndex(html) {
  return html.replace(/<meta name="robots" content="[^"]*" \/>/, '<meta name="robots" content="noindex" />');
}

export default async function handler(req, res) {
  const code = statusCode(req.query?.code);
  let html = fallbackHtml(code);
  try {
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const shell = await fetch(`https://${host}/app.html`, { signal: AbortSignal.timeout(3000) });
    const type = shell.headers.get('content-type') || '';
    const body = shell.ok && type.includes('text/html') ? await shell.text() : '';
    if (isAppShell(body)) html = withNoIndex(body);
  } catch {
    html = fallbackHtml(code);
  }
  res.statusCode = code;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(html);
}
