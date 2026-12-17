import { handleCors, authenticate, getServiceClient } from './_lib.js';

const EMAIL = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderCodeEmail(code) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
<div style="max-width:480px;margin:40px auto;background:#ffffff;border-radius:12px;overflow:hidden;">
  <div style="background:#2563EB;padding:32px;text-align:center;"><h1 style="color:#ffffff;margin:0;font-size:24px;">DirectRefer</h1></div>
  <div style="padding:32px;">
    <h2 style="color:#1a1a2e;margin:0 0 16px;font-size:20px;">Your work email code</h2>
    <p style="color:#555;line-height:1.6;margin:0 0 24px;">Enter this code in DirectRefer settings to verify your work email.</p>
    <p style="font-size:32px;letter-spacing:8px;font-weight:bold;text-align:center;color:#1a1a2e;margin:0 0 24px;">${escapeHtml(code)}</p>
    <p style="color:#888;font-size:13px;line-height:1.5;margin:0;">The code expires in 10 minutes. If you didn't ask for it, ignore this email.</p>
  </div>
</div></body></html>`;
}

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const auth = await authenticate(req);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !EMAIL.test(email)) {
    return res.status(400).json({ error: 'Enter a valid work email.' });
  }

  const from = process.env.FROM_EMAIL;
  const resendKey = process.env.RESEND_API_KEY;
  if (!from || !resendKey) return res.status(503).json({ error: 'Work email verification is not available right now.' });

  const { data, error } = await getServiceClient().rpc('send_work_email_otp', { p_user_id: auth.user.id, p_email: email });
  if (error || !data) {
    console.error('send_work_email_otp failed:', error?.message);
    return res.status(503).json({ error: 'Work email verification is not available right now.' });
  }
  if (!data.success || !data.code) return res.status(400).json({ error: data.message || 'Could not send a code.' });

  const testInbox = process.env.EMAIL_TEST_RECIPIENT || '';
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [testInbox || data.email || email],
      subject: 'Your DirectRefer work email code',
      html: renderCodeEmail(data.code),
    }),
  });
  if (!response.ok) {
    console.error('Work email code send failed:', response.status);
    return res.status(502).json({ error: 'We could not send the code. Try again in a minute.' });
  }

  return res.status(200).json({ success: true, message: `We sent a 6-digit code to ${data.email || email}` });
}
