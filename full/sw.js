// Service worker: makes the game installable and playable offline.
// Cache-first ("stale-while-revalidate"): answers instantly from the cache and refreshes the
// cache in the background, so a new version shows up on the next launch.
const PREFIX = 'kiwi-rush-full-';
const CACHE = PREFIX + '5962f31e9e';
const ASSETS = ["./","./index.html","./game.js?v=5962f31e9e","./manifest.webmanifest","../icons/icon-192.png","../icons/icon-512.png"];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  // drop this edition's old caches (and the pre-edition "kiwi-rush-<version>" ones)
  const stale = (k) => k !== CACHE && (k.startsWith(PREFIX) || /^kiwi-rush-[0-9a-z]+$/.test(k));
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter(stale).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req);
      // versioned files (game.js?v=<hash>) never change: no need to refresh them
      if (hit && new URL(req.url).searchParams.has('v')) return hit;
      const fresh = fetch(req).then((res) => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      });
      if (hit) {
        event.waitUntil(fresh.catch(() => undefined));
        return hit;
      }
      return fresh.catch(async () => (await cache.match('./index.html')) || Response.error());
    }),
  );
});
