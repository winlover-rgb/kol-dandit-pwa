/* Kol Dandit PWA service worker */
const CACHE = 'kol-dandit-v12';
const SHELL = [
  './',
  'index.html',
  'manifest.json',
  'logo.png',
  'icon-192.png',
  'icon-512.png'
];
const API_HOST = 'kol-dandit-api.vercel.app';

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .catch(() => {})
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return; // never cache POST/PUT/DELETE

  const url = new URL(req.url);

  // API GETs: network-first, fall back to cache when offline
  if (url.hostname === API_HOST) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then(hit =>
          hit || new Response('[]', { headers: { 'Content-Type': 'application/json' } })))
    );
    return;
  }

  // App shell / static: cache-first, then network (and cache new statics)
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      return fetch(req).then(res => {
        if (res && res.ok && url.origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => {
        if (req.mode === 'navigate') return caches.match('index.html');
        return new Response('', { status: 504 });
      });
    })
  );
});
