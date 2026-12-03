/* Service worker de Boutik : fait démarrer l'application sans réseau.
 * - Fichiers fixes (/_next/static, icônes, lecteur de codes-barres) : cache d'abord.
 * - Pages : réseau d'abord, la dernière copie vue en secours.
 * - /api/ : jamais gardé (données et jetons ne passent pas par ce cache).
 * - Une nouvelle version attend le feu vert de l'application (message SKIP_WAITING). */
const VERSION = "v1";
const STATIC_CACHE = `boutik-static-${VERSION}`;
const PAGES_CACHE = `boutik-pages-${VERSION}`;
const OFFLINE_PAGES = ["/accueil", "/vente"];

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/vendor/")
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES_CACHE)
      .then((cache) => Promise.allSettled(OFFLINE_PAGES.map((page) => cache.add(page)))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("boutik-") && ![STATIC_CACHE, PAGES_CACHE].includes(name))
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function networkFirst(request) {
  const cache = await caches.open(PAGES_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  }
});
