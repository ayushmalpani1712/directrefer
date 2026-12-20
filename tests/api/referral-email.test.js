import { describe, it, expect } from 'vitest';
import { renderEmail } from '../../api/_shared/referralEmail.js';

const base = { state: 'waiting', recipientName: 'Asha', otherName: 'Ravi Kumar', jobTitle: 'SDE II', siteUrl: 'https://www.directrefer.in' };
const LINK = 'https://careers.example.com/jobs/123?a=1&b=2';

describe('referral emails and the job link', () => {
  it('shows the job posting link in the new request email', () => {
    const { html, text } = renderEmail({ ...base, template: 'referral_request', jobUrl: LINK });
    expect(html).toContain('href="https://careers.example.com/jobs/123?a=1&amp;b=2"');
    expect(html).toContain('careers.example.com');
    expect(text).toContain(`Job posting: ${LINK}`);
  });

  it('shows the job posting link in the reminder email', () => {
    const { html, text } = renderEmail({ ...base, template: 'referral_reminder', jobUrl: LINK });
    expect(html).toContain('href="https://careers.example.com/jobs/123?a=1&amp;b=2"');
    expect(text).toContain(`Job posting: ${LINK}`);
  });

  it('leaves the email as it was when there is no link', () => {
    const { html, text } = renderEmail({ ...base, template: 'referral_request' });
    expect(html).not.toContain('Job posting');
    expect(text).not.toContain('Job posting');
  });

  it('never puts a stored value that is not a web link into the email', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'nonsense', 'https://exa"mple.com/<x>']) {
      const { html, text } = renderEmail({ ...base, template: 'referral_request', jobUrl: bad });
      expect(html).not.toContain('Job posting');
      expect(text).not.toContain('Job posting');
    }
  });

  it('does not add the link to the status email sent to the job seeker', () => {
    const { html } = renderEmail({ ...base, template: 'referral_status', state: 'accepted', jobUrl: LINK });
    expect(html).not.toContain('Job posting');
  });
});

describe('referral emails and the job ID', () => {
  it('shows the job ID in the new request and reminder emails', () => {
    for (const template of ['referral_request', 'referral_reminder']) {
      const { html, text } = renderEmail({ ...base, template, jobRef: 'REQ-12345' });
      expect(html).toContain('Job ID: REQ-12345');
      expect(text).toContain('Job ID: REQ-12345');
    }
  });

  it('leaves the email as it was when there is no job ID or the stored value is not a plain ID', () => {
    for (const bad of [undefined, '', '<b>1</b>', 'x'.repeat(41)]) {
      const { html, text } = renderEmail({ ...base, template: 'referral_request', jobRef: bad });
      expect(html).not.toContain('Job ID');
      expect(text).not.toContain('Job ID');
    }
  });
});
