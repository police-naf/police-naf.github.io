// Police Glendale NAF — official tables-load service worker (2026-12-23).
// Before: install precached ~44 URLs (~7MB incl. duplicate ./ + ./index.html
// and every identity/team image), competing with first paint; every
// same-origin GET was network-first no-store, so warm loads refetched all.
// Official: precache only the shell; versioned assets cache-first (runtime);
// navigation network-first with 2.5s timeout -> cached shell fallback.
// Firebase / cross-origin: untouched, straight to network.
const CACHE = "glendale-naf-official-static-name-pin-20261223";
const SHELL = [
  "./index.html",
  "./manifest.webmanifest?v=20261219-logo2",
  "./icons/favicon-32.png?v=20261219-logo2",
  "./assets/logo/glendale-naf-logo-256.webp?v=20261219-logo2",
];
self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))));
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
  const isNav = req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith(".html");
  if (isNav) {
    e.respondWith((async () => {
      try {
        const fresh = await Promise.race([
          fetch(req),
          new Promise((_, rej) => setTimeout(() => rej(new Error("nav-timeout")), 2500)),
        ]);
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE);
          cache.put("./index.html", fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch (_) {
        const cached = await caches.match("./index.html", { ignoreSearch: true });
        if (cached) return cached;
        return fetch(req);
      }
    })());
    return;
  }
  // Versioned static assets: cache-first, fill runtime cache on miss.
  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: false });
    if (cached) return cached;
    const fresh = await fetch(req);
    if (fresh && fresh.ok) {
      const cache = await caches.open(CACHE);
      cache.put(req, fresh.clone()).catch(() => {});
    }
    return fresh;
  })());
});
