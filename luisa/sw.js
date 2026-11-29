// Guarda la app en el celu para que abra sin señal. Los datos los guarda Firebase aparte.
const V = 'luisa-v10';
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const SHELL = ['./', './index.html', './fb.js', './config.js', './manifest.webmanifest', './icon-192.png', './icon-180.png', './favicon-32.png',
  'https://cdnjs.cloudflare.com/ajax/libs/marked/4.3.0/marked.min.js',
  FB + 'firebase-app.js', FB + 'firebase-auth.js', FB + 'firebase-firestore.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const cacheable = u => u.origin === location.origin || u.href.startsWith(FB) || u.host === 'cdnjs.cloudflare.com' || u.host === 'fonts.googleapis.com' || u.host === 'fonts.gstatic.com';
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (!cacheable(u)) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(V).then(x => x.put('./index.html', c)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) { const c = r.clone(); caches.open(V).then(x => x.put(req, c)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});
