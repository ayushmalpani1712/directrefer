import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

function loadWorker(networkBody) {
  const stores = new Map()
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map())
    const m = stores.get(name)
    return {
      match: async (req) => m.get(req.url ?? req),
      put: async (req, res) => { m.set(req.url ?? req, res) },
      addAll: async () => {},
    }
  }
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (k) => stores.delete(k),
    match: async (req) => { for (const m of stores.values()) { const hit = m.get(req.url ?? req); if (hit) return hit } },
  }
  const listeners = {}
  const response = (body) => ({ ok: true, body, headers: { get: () => 'image/png' }, clone() { return response(body) } })
  const self = {
    location: { origin: 'https://www.directrefer.in' },
    registration: { active: true },
    addEventListener: (type, fn) => { listeners[type] = fn },
    clients: { claim: async () => {} },
  }
  const ctx = { self, caches, fetch: async () => response(networkBody.value), URL, Response: class { constructor(b, i) { this.body = b; this.status = i?.status } }, console }
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), ctx)
  const request = (url) => ({ url, method: 'GET', mode: 'no-cors', destination: 'image' })
  const fire = async (url) => {
    let reply
    const waits = []
    listeners.fetch({ request: request(url), respondWith: (p) => { reply = p }, waitUntil: (p) => waits.push(p) })
    const res = await reply
    await Promise.all(waits)
    await new Promise((r) => setTimeout(r, 0))
    return res.body
  }
  return { fire }
}

describe('service worker image cache', () => {
  it('shows a replaced image on the next visit instead of the old one forever', async () => {
    const network = { value: 'old logo' }
    const sw = loadWorker(network)
    expect(await sw.fire('https://www.directrefer.in/logo-emblem.webp')).toBe('old logo')
    network.value = 'new logo'
    await sw.fire('https://www.directrefer.in/logo-emblem.webp')
    expect(await sw.fire('https://www.directrefer.in/logo-emblem.webp')).toBe('new logo')
  })
})
