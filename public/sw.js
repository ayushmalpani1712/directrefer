const BUILD = 'dr-build-__BUILD_ID__'
const SHELL_CACHE = `dr-shell-${BUILD}`
const ASSET_CACHE = `dr-assets-${BUILD}`
const MEDIA_CACHE = 'dr-media-v5'
const OFFLINE_URL = '/offline.html'
const SHELL = [OFFLINE_URL, '/pwa-icon-192.png']
const PAGE_TIMEOUT_MS = 12000

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then((value) => { clearTimeout(timer); resolve(value) }, (error) => { clearTimeout(timer); reject(error) })
  })
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL)))
  if (!self.registration.active) self.skipWaiting()
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    const assetCaches = keys.filter((k) => k.startsWith('dr-assets-') && k !== ASSET_CACHE)
    const keepPrevious = assetCaches.slice(-1)
    await Promise.all(keys.filter((k) => {
      if (k === SHELL_CACHE || k === ASSET_CACHE || k === MEDIA_CACHE) return false
      if (keepPrevious.includes(k)) return false
      return true
    }).map((k) => caches.delete(k)))
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable()
    await self.clients.claim()
  })())
})

function isBypassed(url) {
  if (url.origin !== self.location.origin) return true
  if (url.pathname.startsWith('/api/')) return true
  if (url.pathname === '/sw.js' || url.pathname === '/sw-register.js') return true
  return false
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request)
  if (cached) return cached
  const response = await fetch(request)
  const type = (response && response.headers.get('content-type')) || ''
  if (response && response.ok && !type.includes('text/html')) {
    const copy = response.clone()
    caches.open(cacheName).then((cache) => cache.put(request, copy))
  }
  return response
}

async function staleWhileRevalidate(event, request, cacheName) {
  const cache = await caches.open(cacheName)
  const cached = await cache.match(request)
  const refresh = fetch(request).then((response) => {
    const type = (response && response.headers.get('content-type')) || ''
    if (response && response.ok && !type.includes('text/html')) cache.put(request, response.clone())
    return response
  })
  if (cached) {
    event.waitUntil(refresh.catch(() => {}))
    return cached
  }
  return refresh
}

async function networkFirstPage(event) {
  try {
    return await withTimeout((async () => {
      const preloaded = await event.preloadResponse
      if (preloaded) return preloaded
      return fetch(event.request)
    })(), PAGE_TIMEOUT_MS)
  } catch {
    const offline = await caches.match(OFFLINE_URL)
    return offline || new Response('You’re offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (isBypassed(url)) return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(event))
    return
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, ASSET_CACHE))
    return
  }

  if (request.destination === 'image' || request.destination === 'font' || /\.(png|jpe?g|gif|webp|svg|ico|woff2?)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(event, request, MEDIA_CACHE).catch(() => new Response('', { status: 504 })))
  }
})

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  const title = data.title || 'DirectRefer'
  event.waitUntil((async () => {
    await self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/pwa-icon-192.png',
      badge: '/pwa-icon-192.png',
      tag: data.tag || undefined,
      data: { url: typeof data.url === 'string' && data.url.startsWith('/') && !data.url.startsWith('//') && !data.url.startsWith('/\\') ? data.url : '/notifications' },
    })
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
        await client.focus()
        if ('navigate' in client) await client.navigate(target)
        return
      }
    }
    await self.clients.openWindow(target)
  })())
})
