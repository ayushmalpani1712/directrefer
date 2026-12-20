import { supabase } from '@/lib/supabase'

export type ShareKind = 'job' | 'profile'

export interface ShareLink {
  code: string
  kind: ShareKind
  path: string
  label: string | null
  clicks: number
  created_at: string
  last_click_at: string | null
}

const CODE = /^[0-9a-f]{10}$/

export function shareUrl(origin: string, path: string, code: string | null): string {
  return code ? `${origin}${path}?s=${code}` : `${origin}${path}`
}

export function readShareCode(search: string): string | null {
  const code = new URLSearchParams(search).get('s')
  return code && CODE.test(code) ? code : null
}

export function shareTargets(url: string, text: string): { whatsapp: string; linkedin: string; x: string; email: string } {
  const u = encodeURIComponent(url)
  const t = encodeURIComponent(text)
  return {
    whatsapp: `https://api.whatsapp.com/send?text=${t}%20${u}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    x: `https://twitter.com/intent/tweet?text=${t}&url=${u}`,
    email: `mailto:?subject=${t}&body=${t}%0A%0A${u}`,
  }
}

export async function createShareLink(kind: ShareKind, path: string, label: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('create_share_link', { p_kind: kind, p_path: path, p_label: label.slice(0, 120) })
  if (error || typeof data !== 'string') return null
  return data
}

export async function fetchMyShareLinks(): Promise<ShareLink[]> {
  const { data, error } = await supabase.rpc('my_share_links')
  if (error || !Array.isArray(data)) return []
  return data as ShareLink[]
}

const landedWith = typeof window === 'undefined' ? '' : window.location.search

export function landedShareCode(): string | null {
  return readShareCode(landedWith)
}

export interface SharedJobSeeker {
  id: string
  full_name: string | null
  city: string | null
  state: string | null
  headline: string | null
  preferred_role: string | null
  is_open_to_work: boolean | null
  experience_years: number | null
  skills: unknown
  experience: unknown
  education: unknown
  projects: unknown
  certifications: unknown
  achievements: unknown
  about: string | null
}

export async function fetchSharedJobSeeker(code: string, userId: string): Promise<SharedJobSeeker | null> {
  const { data, error } = await supabase.rpc('shared_job_seeker', { p_code: code })
  if (error || !data || typeof data !== 'object') return null
  const row = data as SharedJobSeeker
  return row.id === userId ? row : null
}

export async function deleteShareLink(code: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('delete_share_link', { p_code: code })
  return !error && data === true
}

let recorded = false

export function recordShareVisit(): void {
  if (recorded || typeof window === 'undefined' || navigator.webdriver === true) return
  const code = readShareCode(landedWith)
  if (!code) return
  recorded = true
  void supabase.rpc('record_share_click', { p_code: code }).then(() => undefined, () => undefined)
}
