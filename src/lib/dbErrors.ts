const DUPLICATE_REQUEST = 'You already have an open request with this professional for this role'

const SAFE_MESSAGES = [
  /^You cannot request a referral from yourself/,
  /^Referral requests can only go to professionals/,
  /^This professional has no referral slots left this month/,
  /^This professional is not taking referral requests right now/,
  /^You already have an open request/,
  /^You are doing that too often/,
  /^You can message a job seeker once they ask you for a referral/,
  /^New referral requests are paused for now/,
  /^Posting new jobs is paused for now/,
  /^Messaging is paused for now/,
  /^DirectRefer is under maintenance/,
]

export function friendlyDbMessage(error: { code?: string | null; message?: string | null } | null | undefined): string | null {
  if (!error) return null
  if (error.code === '23505') return DUPLICATE_REQUEST
  const message = error.message?.trim()
  if (error.code !== 'P0001' || !message) return null
  return SAFE_MESSAGES.some((re) => re.test(message)) ? message : null
}

export class FriendlyDbError extends Error {}
