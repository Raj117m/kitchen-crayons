/* Service worker: lets the app open with no signal and start fast. It keeps a copy of the app's own files only.
   Anything from /api (the shared data) is never kept here, so figures are always fresh and nothing private is stored. */
const CACHE = 'kc-shell-v2';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || /\/api\//.test(url.pathname)) return;   // network only
  // Pages and files: always try the network first (so an update shows at once), keep a copy, and use the copy only when offline.
  e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(req, c)); } return r; }).catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' })));
});
