// Newest version when online, the saved copy when not.
const SHELF = 'ink-toys';
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELF).then(c => c.add('./'))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(SHELF).then(c => c.put(key, copy))); } return r; }).catch(() => caches.match(key).then(r => r || Response.error()))); });
