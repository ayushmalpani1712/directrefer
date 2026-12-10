const FREE_EMAIL_PROVIDERS: readonly string[] = [
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'yahoo.co.in',
  'yahoo.co.uk',
  'ymail.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'protonmail.ch',
  'gmx.com',
  'gmx.de',
  'mail.com',
  'zoho.com',
  'yandex.com',
  'aol.com',
  'mail.ru',
  'qq.com',
  '163.com',
  '126.com',
  'rediffmail.com',
  'inbox.com',
  'email.com',
  'fastmail.com',
  'hushmail.com',
  'tutanota.com',
  'tutamail.com',
  'guerrillamail.com',
  'tempmail.com',
  'throwawaymail.com',
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'localhost',
]

const FREE_SET = new Set(FREE_EMAIL_PROVIDERS)

export function isFreeEmailProvider(email: string | null | undefined): boolean {
  if (!email) return true
  const at = email.lastIndexOf('@')
  if (at < 0) return true
  const domain = email.slice(at + 1).trim().toLowerCase()
  if (!domain) return true
  return FREE_SET.has(domain)
}

export function emailDomain(email: string | null | undefined): string | null {
  if (!email) return null
  const at = email.lastIndexOf('@')
  if (at < 0) return null
  const domain = email.slice(at + 1).trim().toLowerCase()
  return domain || null
}

export { FREE_EMAIL_PROVIDERS }
