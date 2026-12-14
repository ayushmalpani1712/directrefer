import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { handleCors, checkRateLimit, getClientIp } from './_lib.js';

async function isPwnedPassword(password) {
  const hashHex = createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase();
  const prefix = hashHex.slice(0, 5);
  const suffix = hashHex.slice(5);
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { 'Add-Padding': 'true' },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return false;
    const body = await res.text();
    return body.split('\r\n').some((line) => line.split(':')[0] === suffix);
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { token, password } = req.body;
    if (typeof token !== 'string' || !token || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Token and password are required' });
    }
    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({ error: 'Password must be between 8 and 72 characters' });
    }

    const ip = getClientIp(req);
    const rateKey = `reset-password:${ip}`;
    const { allowed, retryAfterMs } = checkRateLimit(rateKey, 5, 20);
    if (!allowed) {
      return res.status(429).json({
        error: 'Too many requests. Please try again later.',
        retryAfterMs,
      });
    }

    if (await isPwnedPassword(password)) {
      return res.status(400).json({ error: 'This password has appeared in a data breach. Please choose a different one.' });
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return res.status(500).json({ error: 'Server configuration error' });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: verified, error: verifyError } = await supabase.auth.verifyOtp({
      type: 'recovery',
      token_hash: token,
    });
    const userId = verified?.user?.id;

    if (verifyError || !userId) {
      return res.status(400).json({ error: 'Invalid or expired reset link. Please request a new one.' });
    }

    const { error: updateError } = await supabase.auth.admin.updateUserById(userId, { password });

    if (updateError) {
      console.error('Password update error:', updateError);
      return res.status(500).json({ error: 'Failed to update password. Please try again.' });
    }

    if (verified.session?.access_token) {
      await supabase.auth.admin.signOut(verified.session.access_token, 'global').catch(() => {});
    }

    return res.status(200).json({ success: true, message: 'Password updated successfully.' });

  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
