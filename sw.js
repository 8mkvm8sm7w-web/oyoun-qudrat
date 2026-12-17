/* OYOUN — BEYOND LEARNING Service Worker (v10.1.0 — Cache Bypass Hardening)
 * Cache strategy:
 *   - Core HTML: network-first with cache fallback
 *   - Static question banks & icons: cache-first with safe versioned cache
 *   - Requests containing ?nocache bypass both cache reads and writes
 *   - Never caches student data, backups, or localStorage payloads
 */
const CACHE_NAME = 'oyoun-shell-v10.1.0';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './quant-bank.js',
  './verbal-bank.js',
  './psychometrics-engine.js',
  './oyoun-v10-ui.js',
  './oyoun-testing-twin.js',
  './oyoun-learning-intel.js',
  './oyoun-core.js',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS.map((asset) => new Request(asset, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME && key.startsWith('oyoun-shell-')).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Restore/backup flows must remain outside the Service Worker cache.
  if (url.searchParams.has('oy_restore')) return;

  // Explicit cache-bypass: do not read from or write to any cache.
  if (url.searchParams.has('nocache')) {
    event.respondWith(fetch(req));
    return;
  }

  const isHtml = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/');
  if (isHtml) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.open(CACHE_NAME).then((cache) =>
          cache.match(req).then((cached) => cached || cache.match('./index.html'))
        ))
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            cache.put(req, copy);
          }
          return res;
        });
      })
    )
  );
});
