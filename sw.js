// Police Glendale NAF — official tables-load service worker (2026-12-23).
// Save-fix 2026-12-31: cache bump + one forced navigation of stale tabs
// on activation (owner condition C). Shell/strategy otherwise unchanged
// from the live sw.js fetched 2026-12-31 (CACHE desktop-mode-20261226).
const CACHE = "glendale-naf-savefix-20261231";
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
    // Force stale open tabs onto the new build once. The marker query
    // prevents loops; local draft/state in localStorage survives.
    try {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      await Promise.allSettled(wins.map((w) => {
        const u = new URL(w.url);
        if (u.origin !== self.location.origin) return null;
        if (u.searchParams.get("v") === "20261231-savefix1") return null;
        u.searchParams.set("v", "20261231-savefix1");
        return w.navigate(u.href);
      }));
    } catch (_) {}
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
