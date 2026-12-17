import { supabase } from '@/lib/supabase'
import { safeHref } from '@/lib/safeHref'

const STORAGE_LINK = /\/storage\/v\d+\/object\//
const cache = new Map<string, { url: string; expiresAt: number }>()

export function isStoredFileLink(url: string | undefined | null): url is string {
  return !!url && STORAGE_LINK.test(url)
}

export function storedFileLink(bucket: string, path: string): string {
  const base = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
  return `${base}/storage/v1/object/${bucket}/${path}`
}

export async function getViewableFileUrl(url: string): Promise<string> {
  if (!isStoredFileLink(url)) {
    const safe = safeHref(url)
    if (!safe) throw new Error('This link is not safe to open')
    return safe
  }

  const hit = cache.get(url)
  if (hit && hit.expiresAt > Date.now()) return hit.url

  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) throw new Error('Sign in to view this file')

  const res = await fetch('/api/file-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ url }),
  })
  const body = (await res.json().catch(() => ({}))) as { url?: string; expiresIn?: number; error?: string }
  if (!res.ok || !body.url) throw new Error(body.error || 'Could not open this file')

  const ttlMs = Math.max(30, (body.expiresIn ?? 600) - 60) * 1000
  cache.set(url, { url: body.url, expiresAt: Date.now() + ttlMs })
  return body.url
}

export async function openStoredFile(url: string): Promise<void> {
  const tab = window.open('', '_blank')
  if (tab) tab.opener = null
  try {
    const viewable = await getViewableFileUrl(url)
    if (tab) tab.location.href = viewable
    else window.location.assign(viewable)
  } catch (err) {
    tab?.close()
    throw err
  }
}

export function clearFileUrlCache(): void {
  cache.clear()
}
