// This template is filled at build time. Cache only public app files, never
// card data, Supabase responses, Google sign-in requests or session tokens.
const CACHE_PREFIX = "studia-cards-offline-";
const CACHE = CACHE_PREFIX + "__BUILD_VERSION__";
const BASE = new URL(self.registration.scope);
const FILES = __PRECACHE_FILES__;
const ASSETS = new Set(FILES.map(file => new URL(file, BASE).href));
const ROUTES = new Set(["", "index.html", "study", "decks", "create", "stats", "review"]);
const SHELL = new URL("index.html", BASE).href;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(
    [...ASSETS].map(url => new Request(url, { cache: "reload", credentials: "omit" }))
  )));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(CACHE_PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== BASE.origin || !url.pathname.startsWith(BASE.pathname)) return;
  if (request.mode === "navigate") {
    const path = url.pathname.slice(BASE.pathname.length).replace(/\/$/, "");
    // OAuth callbacks must go to the network and never be stored.
    if (!ROUTES.has(path) || ["code", "error", "error_description", "access_token", "refresh_token"].some(key => url.searchParams.has(key))) return;
    event.respondWith(fetch(request).catch(async error => {
      const cached = await (await caches.open(CACHE)).match(SHELL);
      if (cached) return cached;
      throw error;
    }));
  } else if (ASSETS.has(url.href)) {
    event.respondWith((async () => {
      const cached = await (await caches.open(CACHE)).match(url.href);
      return cached || fetch(request);
    })());
  }
});
