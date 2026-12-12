// Police Glendale NAF — network-first service worker.
// Online: always fetch the newest page (a bookmarked/saved copy can never
// stay stale). Offline: fall back to the last fetched copy so the page
// still opens. Only same-origin GET requests are handled; Firebase and
// every other origin always go straight to the network.
const CACHE = "glendale-naf-v2-netfirst-stage80-fixed-bar-complaints-full-table-r2";
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      await Promise.allSettled([cache.add("./"), cache.add("./index.html")]);
    } catch (_) {}
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    try {
      const fresh = await fetch(req, { cache: "no-store" });
      if (fresh && fresh.ok) {
        const cache = await caches.open(CACHE);
        cache.put(req, fresh.clone()).catch(() => {});
      }
      return fresh;
    } catch (_) {
      const cached = await caches.match(req, { ignoreSearch: true });
      if (cached) return cached;
      throw _;
    }
  })());
});
