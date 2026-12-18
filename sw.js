/* OYOUN — Unified Production Service Worker (Fast Shell + Persistent Bank Cache) */
const CACHE_NAME = 'oyoun-shell-living-20261218-r6';
const BANK_CACHE = 'oyoun-banks-v1';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './oyoun-engine.js',
  './icon-192.png',
  './icon-512.png'
];
const BANK_ASSETS = [
  './quant-bank.js',
  './verbal-bank.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS.map((asset) => new Request(asset, { cache: 'reload' }))))
      .then(() => caches.open(BANK_CACHE).then((bc) => Promise.allSettled(
        BANK_ASSETS.map((asset) => bc.match(asset).then((hit) => hit || bc.add(asset)))
      )))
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
  if (url.searchParams.has('nocache')) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // Huge immutable question banks -> Cache-First in persistent BANK_CACHE (never wiped on shell updates)
  const isBank = url.pathname.endsWith('/quant-bank.js') || url.pathname.endsWith('/verbal-bank.js');
  if (isBank) {
    event.respondWith(
      caches.open(BANK_CACHE).then((bc) =>
        bc.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.ok) bc.put(req, res.clone()).catch(() => {});
            return res;
          });
        })
      )
    );
    return;
  }

  // HTML + App Engine JS -> Network-First with Cache Fallback (prevents stale iOS Safari mismatches!)
  const isDynamicShell = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html') || url.pathname.endsWith('/oyoun-engine.js') || url.pathname.endsWith('/manifest.webmanifest');
  if (isDynamicShell) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((m) => m || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
    );
    return;
  }

  // Icons & static assets -> Cache-First
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      });
    })
  );
});
