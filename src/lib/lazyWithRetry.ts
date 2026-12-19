import { lazy } from 'react'

export const CHUNK_RELOAD_KEY = 'dr_chunk_reload'
export const CHUNK_RELOAD_GAP_MS = 60_000

type LazyModule = { default: React.ComponentType<any> }
type LazyComponent = React.LazyExoticComponent<React.ComponentType<any>>

function isChunkLoadError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : ''
  if (!msg) return false
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('dynamically imported module') ||
    msg.includes('loading chunk') ||
    msg.includes('loading module') ||
    (msg.includes('fetch') && msg.includes('network'))
  )
}

function reloadedRecently(now: number): boolean {
  try {
    const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0')
    return Number.isFinite(last) && last > 0 && now - last < CHUNK_RELOAD_GAP_MS
  } catch {
    return true
  }
}

export async function loadWithRetry(
  factory: () => Promise<LazyModule>,
  reload: () => void = () => window.location.reload(),
  now: () => number = Date.now,
): Promise<LazyModule> {
  try {
    return await factory()
  } catch (error) {
    if (isChunkLoadError(error) && !reloadedRecently(now())) {
      try {
        sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now()))
      } catch {
        throw error
      }
      reload()
      return { default: () => null }
    }
    throw error
  }
}

export async function loadOptional(factory: () => Promise<LazyModule>): Promise<LazyModule> {
  try {
    return await factory()
  } catch {
    return { default: () => null }
  }
}

export function lazyWithRetry(factory: () => Promise<LazyModule>): LazyComponent {
  return lazy(() => loadWithRetry(factory))
}

export function lazyOptional(factory: () => Promise<LazyModule>): LazyComponent {
  return lazy(() => loadOptional(factory))
}
