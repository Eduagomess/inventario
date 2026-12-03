/* ACT Inventario Mobile: shell cache without touching inventory localStorage. */
const CACHE = 'act-inventario-pwa-v1-20261203';
const PREFIX = 'act-inventario-pwa-';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];
const QR_LIBRARY = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    // Offline QR reading depends on caching this library while connected.
    try {
      const lib = await fetch(QR_LIBRARY, { mode: 'no-cors' });
      if (lib.ok || lib.type === 'opaque') await cache.put(QR_LIBRARY, lib);
    } catch (_) { /* Keep PWA install working without an external CDN. */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(name => name.startsWith(PREFIX) && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.href === QR_LIBRARY) {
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
        if (online.ok) await cache.put('./index.html', online.clone());
        return online;
      } catch (_) {
        return await cache.match('./index.html') || await cache.match('./');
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
