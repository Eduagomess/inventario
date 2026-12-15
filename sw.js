/* ACT Mobile: somente o app e bibliotecas em CacheStorage; trabalhos de campo em localStorage até o PC confirmar importação. */
const PREFIX = `act-inventario-pwa-${new URL(self.registration.scope).pathname}::`;
const CACHE = `${PREFIX}v23`;
const SHELL = ['./index.html', './manifest.json', './icons/act-192.png', './icons/act-512.png'];
const OPTIONAL_ASSETS = ['./manifest.webmanifest', './favicon.ico', './apple-touch-icon.png', './icons/act-apple-180.png', './icons/act-32.png', './icons/act-maskable-512.png'];
const QR_LIBRARY = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
const BARCODE_LIBRARY = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.23.0/umd/index.min.js';
const BARCODE_FALLBACK = 'https://unpkg.com/@zxing/library@0.23.0/umd/index.min.js';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(name => name.startsWith(PREFIX) && name !== CACHE).map(name => caches.delete(name)));
    const cache = await caches.open(CACHE);
    await Promise.allSettled(OPTIONAL_ASSETS.map(asset => cache.add(asset)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.href === QR_LIBRARY || url.href === BARCODE_LIBRARY || url.href === BARCODE_FALLBACK) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const stored = await cache.match(request);
      if (stored) return stored;
      const fresh = await fetch(request);
      if (fresh.ok || fresh.type === 'opaque') await cache.put(request, fresh.clone());
      return fresh;
    })());
    return;
  }

  if (url.origin !== self.location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const online = await fetch(request);
        if (!online.ok) throw new Error('Página indisponível');
        await cache.put('./index.html', online.clone()).catch(() => {});
        return online;
      } catch {
        return await cache.match('./index.html') || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const stored = await cache.match(request);
    if (stored) return stored;
    const fresh = await fetch(request);
    if (fresh.ok) await cache.put(request, fresh.clone());
    return fresh;
  })());
});
