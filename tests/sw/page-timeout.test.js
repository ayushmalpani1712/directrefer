import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function loadWorker(fetchImpl) {
  const listeners = {}
  const offline = { body: 'offline page' }
  const caches = {
    open: async () => ({ match: async () => undefined, put: async () => {}, addAll: async () => {} }),
    keys: async () => [],
    delete: async () => true,
    match: async (req) => ((req.url ?? req) === '/offline.html' ? offline : undefined),
  }
  const self = {
    location: { origin: 'https://www.directrefer.in' },
    registration: { active: true },
    addEventListener: (type, fn) => { listeners[type] = fn },
    clients: { claim: async () => {} },
  }
  const ctx = { self, caches, fetch: fetchImpl, URL, Response: class { constructor(b, i) { this.body = b; this.status = i?.status } }, console, setTimeout: (fn) => setTimeout(fn, 10), clearTimeout }
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), ctx)
  return async (url, preloadResponse) => {
    let reply
    listeners.fetch({ request: { url, method: 'GET', mode: 'navigate' }, preloadResponse, respondWith: (p) => { reply = p }, waitUntil: () => {} })
    return reply
  }
}

describe('opening a page through the service worker', () => {
  it('shows the offline page when the network never answers, instead of hanging', async () => {
    const open = loadWorker(() => new Promise(() => {}))
    const res = await open('https://www.directrefer.in/job-seeker/dashboard', new Promise(() => {}))
    expect(res.body).toBe('offline page')
  })

  it('still returns the real page when the network answers in time', async () => {
    const open = loadWorker(async () => ({ body: 'real page' }))
    const res = await open('https://www.directrefer.in/job-seeker/dashboard', Promise.resolve(undefined))
    expect(res.body).toBe('real page')
  })
})
