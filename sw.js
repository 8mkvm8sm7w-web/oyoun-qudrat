/* OYOUN — Hardened Production Service Worker (Strict Shell + Verified Persistent Bank Cache) */
const CACHE_NAME = 'oyoun-shell-infinity-20261218-r3-hardened';
const BANK_CACHE = 'oyoun-banks-v1';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './oyoun-engine.js',
  './oyoun-infinity-ui.js',
  './icon-192.png',
  './icon-512.png'
];
const BANK_ASSETS = [
  './quant-bank.js',
  './verbal-bank.js'
];

async function cacheAssetStrict(cache, asset) {
  const existing = await cache.match(asset);
  if (existing && existing.ok) return true;
  const req = new Request(asset, { cache: 'reload' });
  const res = await fetch(req);
  if (!res || !res.ok) {
    throw new Error('Failed to cache required asset: ' + asset + ' (HTTP ' + (res ? res.status : 'NET_ERR') + ')');
  }
  const buf = await res.arrayBuffer();
  const headers = new Headers(res.headers);
  headers.set('Content-Length', String(buf.byteLength));
  await cache.put(asset, new Response(buf, { status: res.status, statusText: res.statusText, headers }));
  const verified = await cache.match(asset);
  if (!verified) {
    throw new Error('Cache verification failed after put: ' + asset);
  }
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shellCache = await caches.open(CACHE_NAME);
    await Promise.all(SHELL_ASSETS.map((asset) => cacheAssetStrict(shellCache, asset)));
    const bankCache = await caches.open(BANK_CACHE);
    for (const asset of BANK_ASSETS) { await cacheAssetStrict(bankCache, asset); }
    await self.skipWaiting();
  })());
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

self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'OYOUN_CACHE_STATUS') return;
  event.waitUntil((async () => {
    const shellCache = await caches.open(CACHE_NAME);
    const bankCache = await caches.open(BANK_CACHE);
    const assets = {};
    for (const a of SHELL_ASSETS) {
      const m = await shellCache.match(a);
      assets[a] = { cached: !!(m && m.ok), cache: CACHE_NAME };
    }
    for (const b of BANK_ASSETS) {
      const m = await bankCache.match(b);
      assets[b] = { cached: !!(m && m.ok), cache: BANK_CACHE };
    }
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({ shell_cache: CACHE_NAME, bank_cache: BANK_CACHE, assets });
    }
  })());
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
        bc.match(req, { ignoreSearch: true }).then((cached) => {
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

  // HTML + App Engine JS -> Network-First with Cache Fallback
  const isDynamicShell = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html') || url.pathname.endsWith('/oyoun-engine.js') || url.pathname.endsWith('/oyoun-infinity-ui.js') || url.pathname.endsWith('/manifest.webmanifest');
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
        .catch(() => caches.match(req, { ignoreSearch: true }).then((m) => m || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
    );
    return;
  }

  // Icons & static assets -> Cache-First
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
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
