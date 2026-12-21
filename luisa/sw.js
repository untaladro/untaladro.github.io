// Guarda la app en el celu para que abra sin señal. Los datos los guarda Firebase aparte.
const V = 'luisa-v21';
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const SHELL = ['./', './index.html', './fb.js', './install.js', './config.js', './manifest.webmanifest', './icon-192.png', './icon-180.png', './favicon-32.png',
  'https://cdnjs.cloudflare.com/ajax/libs/marked/4.3.0/marked.min.js',
  FB + 'firebase-app.js', FB + 'firebase-auth.js', FB + 'firebase-firestore.js', FB + 'firebase-messaging.js'];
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

// Avisos que llegan con la app cerrada
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { notification: { body: e.data && e.data.text() } }; }
  const n = d.notification || {};
  const link = (d.fcmOptions && d.fcmOptions.link) || n.click_action || (d.data && d.data.link) || './';
  e.waitUntil(self.registration.showNotification(n.title || 'Llegada de Luisa', {
    body: n.body || '', icon: n.icon || 'icon-192.png', badge: n.badge || 'favicon-32.png', tag: n.tag || 'luisa', renotify: true, data: { link }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if (c.url.includes('/luisa/')) { c.focus(); if (c.navigate) c.navigate(link).catch(() => {}); return; } }
    return self.clients.openWindow(link);
  }));
});
