export function isTestAccount(name: string | null | undefined): boolean {
  return /^(e2e|qa|test|diag)\b/i.test((name ?? '').trim())
}
