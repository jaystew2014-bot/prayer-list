// Keeps a copy of the pages so they still open if the internet drops. Always prefers the newest version.
const C = 'pp-v32', F = ['./', 'index.html', 'tv.html', 'host.html', 'print.html', 'check.html', 'config.js', 'play.js', 'tv.js', 'host.js', 'print.js', 'check.js', 'stage.css', 'play.css', 'host.css', 'fonts/caprasimo.woff2', 'fonts/figtree.woff2', 'art/icon.png', ...['hero', 'a', 'b', 'dark', 'worship'].map(x => `art/bg-${x}.jpg`), ...[1, 2, 3, 4].map(i => `art/stroke${i}.webp`), ...[1, 2, 3].map(i => `art/splat${i}.webp`), 'art/wash2.webp'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('pp-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => { const c = await caches.open(C), hit = await c.match(e.request, { ignoreSearch: true }); const net = fetch(e.request).then(r => { if (r.ok) c.put(u.origin + u.pathname, r.clone()); return r; }); if (!hit) return net; return Promise.race([net.catch(() => hit), new Promise(r => setTimeout(() => r(hit), 3500))]); })());
});
