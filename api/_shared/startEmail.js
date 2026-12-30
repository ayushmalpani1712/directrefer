import { layout, esc } from './referralEmail.js';

export const START_TEMPLATE = 'getting_started';
export const START_KIND = 'getting_started';
export const START_AFTER_DAYS = 2;
export const START_UNTIL_DAYS = 14;
export const START_BATCH = 40;

export function startStep({ asked, refers, hasResume, referrersOpen }) {
  if (asked || refers) return null;
  if (!hasResume) return 'resume';
  return referrersOpen > 0 ? 'ask' : null;
}

export function startDedupeKey(userId) {
  return `start:${userId}`;
}

function companyList(companies) {
  const names = [...new Set((companies ?? []).map((c) => String(c ?? '').trim()).filter(Boolean))].slice(0, 3);
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function renderStartEmail({ step, recipientName, referrersOpen, companies, siteUrl }) {
  const hi = `Hi ${esc(recipientName) || 'there'},`;
  const reason = 'You got this because you joined DirectRefer.';
  if (step === 'resume') {
    const subject = 'Add your resume to ask for a referral';
    const href = `${siteUrl}/app/profile`;
    const html = layout('One step before your first referral', [
      hi,
      'A referrer needs your resume to refer you inside their company. Your profile does not have one yet.',
      'Upload it once as a PDF. It is reused for every request you send.',
    ], { label: 'Add my resume', href }, siteUrl, reason);
    const text = `Hi ${recipientName || 'there'},\n\nA referrer needs your resume to refer you inside their company. Your profile does not have one yet.\nUpload it once as a PDF. It is reused for every request you send.\n\nAdd my resume: ${href}\n\nTurn these emails off in Settings, Notifications: ${siteUrl}/settings?tab=notifications`;
    return { subject, html, text };
  }
  const people = referrersOpen === 1 ? '1 person is' : `${referrersOpen} people are`;
  const where = companyList(companies);
  const subject = referrersOpen === 1 ? '1 person can refer you on DirectRefer' : `${referrersOpen} people can refer you on DirectRefer`;
  const href = `${siteUrl}/app/professionals`;
  const html = layout('Ask for your first referral', [
    hi,
    `You joined DirectRefer but have not asked anyone yet. ${people} taking requests right now${where ? `, at companies such as ${esc(where)}` : ''}.`,
    'Pick one person and send a short request. It takes about two minutes and it is free.',
  ], { label: 'See who can refer me', href }, siteUrl, reason);
  const text = `Hi ${recipientName || 'there'},\n\nYou joined DirectRefer but have not asked anyone yet. ${people} taking requests right now${where ? `, at companies such as ${where}` : ''}.\nPick one person and send a short request. It takes about two minutes and it is free.\n\nSee who can refer me: ${href}\n\nTurn these emails off in Settings, Notifications: ${siteUrl}/settings?tab=notifications`;
  return { subject, html, text };
}
