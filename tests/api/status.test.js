import { describe, expect, it } from 'vitest';
import { isAppShell, statusCode, withNoIndex } from '../../api/status.js';

describe('status page', () => {
  it('answers 500 only when asked, and 403 otherwise', () => {
    expect(statusCode('500')).toBe(500);
    expect(statusCode('403')).toBe(403);
    expect(statusCode(undefined)).toBe(403);
    expect(statusCode('200')).toBe(403);
  });

  it('serves the app only when the fetched page really is the app', () => {
    expect(isAppShell('<html><title>DirectRefer</title><body><div id="root"></div></body></html>')).toBe(true);
    expect(isAppShell('<html><title>Login – Vercel</title><body></body></html>')).toBe(false);
    expect(isAppShell('')).toBe(false);
  });

  it('keeps the error page out of search', () => {
    expect(withNoIndex('<meta name="robots" content="index, follow" />')).toBe('<meta name="robots" content="noindex" />');
  });
});
