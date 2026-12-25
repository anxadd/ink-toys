// Newest version when online, the saved copy when not, and the saved copy too when the network is too slow to wait for.
const SHELF = 'ink-toys', WAIT = 4000;
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELF).then(c => c.add('./'))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request; let put = null;
  const net = fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); put = caches.open(SHELF).then(c => c.put(key, copy)); } return r; });
  e.waitUntil(net.then(() => put, () => {}).catch(() => {})); // the fresh copy is saved even when the old one was shown
  e.respondWith(new Promise(done => { let sent = false; const send = r => { if (r && !sent) { sent = true; done(r); } };
    const slow = setTimeout(() => caches.match(key).then(send), WAIT);
    net.then(r => { clearTimeout(slow); send(r); }, () => { clearTimeout(slow); caches.match(key).then(r => send(r || Response.error())); }); })); });
