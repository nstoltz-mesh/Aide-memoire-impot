// Réseau d'abord (version à jour dès qu'il y a une connexion), copie locale sinon
// ou si le réseau tarde. Un nouveau fichier de l'app doit être ajouté à FILES.
const CACHE = 'compteur-uno';
const TIMEOUT = 2500;
const FILES = ['./', 'index.html', 'style.css', 'score.js', 'app.js', 'manifest.webmanifest',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const network = fetch(request.url, { cache: 'no-cache' }).then((res) => {
      if (res.ok) e.waitUntil(cache.put(request.url, res.clone()));
      return res;
    });
    network.catch(() => {});
    const cached = await cache.match(request, { ignoreSearch: true });
    if (!cached) return network;
    const late = new Promise((ok) => setTimeout(ok, TIMEOUT, cached));
    return Promise.race([network.then((r) => (r.ok ? r : cached)).catch(() => cached), late]);
  })());
});
