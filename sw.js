// Police Glendale NAF — network-first service worker.
// Online: always fetch the newest page (a bookmarked/saved copy can never
// stay stale). Offline: fall back to the last fetched copy so the page
// still opens. Only same-origin GET requests are handled; Firebase and
// every other origin always go straight to the network.
const CACHE = "glendale-naf-official-attendance-name-date-20261223";
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      await Promise.allSettled(["./","./index.html","./academy.html","./manifest.webmanifest?v=20261219-logo2","./favicon.ico?v=20261219-logo2","./icons/favicon-32.png?v=20261219-logo2","./icons/icon-192.png?v=20261219-logo2","./icons/apple-touch-icon-180.png?v=20261219-logo2","./assets/logo/glendale-naf-logo-512.webp?v=20261219-logo2","./assets/logo/glendale-naf-logo-256.webp?v=20261219-logo2","./assets/teams/team-fbi.webp?v=20261219-debt1","./assets/teams/team-sof.webp?v=20261219-debt1","./assets/teams/team-swat.webp?v=20261219-debt1","./assets/teams/team-fto.webp?v=20261219-debt1","./assets/teams/team-ppu.webp?v=20261219-debt1","./assets/teams/team-media.webp?v=20261219-debt1","./assets/export/export-art.jpg?v=20261219-debt1","./assets/identity/operations-v.webp?v=20261219-img2","./assets/identity/operations-h.webp?v=20261219-img2","./assets/identity/honor-v.webp?v=20261219-img2","./assets/identity/honor-h.webp?v=20261219-img2","./assets/identity/plaza-night-v.webp?v=20261219-img2","./assets/identity/plaza-night-h.webp?v=20261219-img2","./assets/identity/records-v.webp?v=20261219-img2","./assets/identity/records-h.webp?v=20261219-img2","./assets/identity/academy-v.webp?v=20261219-img2","./assets/identity/academy-h.webp?v=20261219-img2","./assets/identity/gate-v.webp?v=20261219-img2","./assets/identity/gate-h.webp?v=20261219-img2","./assets/identity/plaza-day-v.webp?v=20261219-img2","./assets/identity/plaza-day-h.webp?v=20261219-img2","./assets/identity/officer-1.webp","./assets/identity/officer-2.webp","./assets/identity/officer-3.webp","./assets/identity/officer-4.webp","./assets/identity/officer-5.webp","./assets/identity/officer-6.webp","./assets/identity/medal-gold.webp","./assets/identity/medal-silver.webp","./assets/identity/medal-bronze.webp"].map((u) => cache.add(u)));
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
