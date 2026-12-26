// Guarda la app en el móvil para que funcione sin conexión. Los datos no pasan por aquí.
const V = 'bunkai-2db782a08010';
const F = ['./', 'index.html', 'style.css', 'core.js', 'icons.js', 'store.js', 'fflate.js', 'xl.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-mask.png', 'fonts/plex-400.woff2', 'fonts/plex-500.woff2', 'fonts/plex-600.woff2'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(F.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('bunkai-') && x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(caches.open(V).then((c) => c.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === 'navigate' ? c.match('./') : null) || fetch(e.request)))); });
