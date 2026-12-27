// Template: the build fills in the version and file list (see vite.config.ts).
const CACHE = 'bunny-vs-wolf-__VERSION__'
const FILES = [/* __FILES__ */]

self.addEventListener('install', (e) => {
  // Bypass the HTTP cache so a new version never mixes in stale files.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))))
})

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('bunny-vs-wolf-') && key !== CACHE) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting() })

self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const hit = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true, ignoreVary: true })
    return hit ?? fetch(request)
  })())
})
