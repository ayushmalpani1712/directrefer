import { campaignSource } from '@/lib/tracker'

export interface Channel {
  id: string
  label: string
  source: string
  medium: string
}

export const CHANNELS: Channel[] = [
  { id: 'linkedin-dm', label: 'LinkedIn message', source: 'linkedin', medium: 'dm' },
  { id: 'linkedin-post', label: 'LinkedIn post', source: 'linkedin', medium: 'post' },
  { id: 'alumni', label: 'Alumni or college group', source: 'alumni', medium: 'group' },
  { id: 'whatsapp', label: 'WhatsApp group', source: 'whatsapp', medium: 'group' },
  { id: 'email', label: 'Personal email', source: 'personal-email', medium: 'email' },
  { id: 'community', label: 'Community or forum', source: 'community', medium: 'post' },
]

export function campaignSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28)
}

export function campaignLink(origin: string, channel: Channel, campaign: string): string {
  const params = new URLSearchParams({ utm_source: channel.source, utm_medium: channel.medium })
  const slug = campaignSlug(campaign)
  if (slug) params.set('utm_campaign', slug)
  return `${origin.replace(/\/$/, '')}/?${params.toString()}`
}

export function trackedAs(channel: Channel, campaign: string): string {
  return campaignSource(channel.source, campaignSlug(campaign)) ?? channel.source
}

export interface OutreachMessage {
  id: string
  title: string
  when: string
  body: string
}

export function outreachMessages(link: string): OutreachMessage[] {
  return [
    {
      id: 'first',
      title: 'First message',
      when: 'LinkedIn message or personal email, one person at a time. Fill in the name and company yourself.',
      body: `Hi [first name],\n\nI run DirectRefer, a small platform where job seekers ask working professionals for a referral. I am looking for people at [company] who would be open to referring a strong candidate now and then.\n\nYou see every request and choose yes or no, and you set how many you take in a month. There is no payment either way.\n\nIf you are open to it, you can set up your profile from your resume here:\n${link}\n\nHappy to answer any questions.`,
    },
    {
      id: 'follow-up',
      title: 'Follow-up',
      when: 'Once, about a week later, only if there was no reply. Do not send a third message.',
      body: `Hi [first name], following up once on my note about DirectRefer. If referring people is not for you, no problem at all. If it is, this link sets up your profile:\n${link}`,
    },
    {
      id: 'post',
      title: 'LinkedIn post',
      when: 'From your own account. Add a line of your own about why you are building this.',
      body: `Most referrals go to people who already know someone inside the company. I am building DirectRefer for everyone else.\n\nIf you work somewhere that is hiring and you would refer a good candidate when you see one, add your profile. You choose who to refer and how many requests you take each month.\n\n${link}`,
    },
    {
      id: 'group',
      title: 'Alumni or WhatsApp group',
      when: 'Only in groups you belong to, and only where the group rules allow links. Ask the admin first if unsure.',
      body: `Hi all, I am building DirectRefer, where job seekers can ask working professionals for a referral. If you are working and open to referring juniors from our network, please add your profile here:\n${link}\n\nYou decide who to refer. Happy to answer questions here.`,
    },
  ]
}

export const OUTREACH_RULES = [
  'Send each message yourself, to one person at a time. No bulk tools and no bought lists.',
  'Say who you are and why you are writing. One follow-up at most.',
  'Do not promise job seekers a job or professionals a reward.',
  'Give each batch its own name so you can tell which one worked.',
]
