const CACHE_NAME = 'dap-web-offline-v1.1.0'
const CORE_ASSETS = ['./', './dap.wasm', './wasm_exec.js', './favicon.svg', './site.webmanifest']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Network-first for HTML navigation so fresh deploys load immediately when online
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return resp
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./'))),
    )
    return
  }

  // Cache-first for static assets, hashed /_astro/* chunks, dap.wasm, and wasm_exec.js
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request).then((resp) => {
        if (resp && resp.ok) {
          const copy = resp.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
        }
        return resp
      })
    }),
  )
})
