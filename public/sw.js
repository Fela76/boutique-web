/* Service worker de l’application : fait marcher l'application sans réseau.
 * - Fichiers fixes (/_next/static, icônes, lecteur de codes-barres) : cache d'abord.
 * - Pages (HTML) : réseau d'abord, la dernière copie en secours. Clé : le chemin, sans paramètres.
 * - Navigation interne de Next (en-tête `RSC: 1`) : réseau d'abord, en secours la réponse complète
 *   gardée au préchauffage. Les réponses partielles (qui dépendent de la page de départ) ne sont
 *   jamais gardées.
 * - Une réponse redirigée n'est jamais gardée (/accueil sans session renvoie /connexion).
 * - /api/ : jamais gardé (données et jetons ne passent pas par ce cache), sauf les photos des
 *   produits (/api/products/<id>/image?v=…) : l'adresse change avec la photo, donc on les garde
 *   pour toujours, cache d'abord, et elles s'affichent hors ligne.
 * - L'application envoie `WARM` après la connexion, avec la liste des pages faite au build.
 * - Une nouvelle version attend le feu vert de l'application (message SKIP_WAITING),
 *   sauf pour remplacer la v1, qui ne savait pas travailler hors ligne. */
const VERSION = "v2";
const STATIC_CACHE = `boutik-static-${VERSION}`;
const PAGES_CACHE = `boutik-pages-${VERSION}`;
const RSC_CACHE = `boutik-rsc-${VERSION}`;
const IMAGES_CACHE = `boutik-images-${VERSION}`;
const CACHES = [STATIC_CACHE, PAGES_CACHE, RSC_CACHE, IMAGES_CACHE];
const PRODUCT_IMAGE = /^\/api\/products\/[0-9a-f-]{36}\/image$/;
const OFFLINE_PAGE = "/hors-ligne.html";
const WARMED_KEY = "/__boutik-prechauffe";
/** Pages d'un élément précis : hors ligne, elles passent par leur page statique « ?id= ». */
const DETAIL_PAGES = [
  { pattern: /^\/ventes\/([^/]+)$/, target: "/ventes/detail" },
  { pattern: /^\/produits\/([^/]+)$/, target: "/produits/fiche" },
  { pattern: /^\/clients\/([^/]+)$/, target: "/clients/fiche" },
  { pattern: /^\/achats\/([^/]+)$/, target: "/achats/fiche" },
  { pattern: /^\/achats\/([^/]+)\/receptionner$/, target: "/achats/fiche/receptionner" },
  { pattern: /^\/fournisseurs\/([^/]+)$/, target: "/fournisseurs/fiche" },
  { pattern: /^\/produits\/([^/]+)\/modifier$/, target: "/produits/fiche/modifier" },
  { pattern: /^\/clients\/([^/]+)\/modifier$/, target: "/clients/fiche/modifier" },
  {
    pattern: /^\/fournisseurs\/([^/]+)\/modifier$/,
    target: "/fournisseurs/fiche/modifier",
  },
  { pattern: /^\/depenses\/([^/]+)$/, target: "/depenses/fiche" },
  { pattern: /^\/depenses\/([^/]+)\/modifier$/, target: "/depenses/fiche/modifier" },
  { pattern: /^\/stock\/inventaires\/([^/]+)$/, target: "/stock/inventaires/fiche" },
  { pattern: /^\/stock\/mouvements\/([^/]+)$/, target: "/stock/mouvements/fiche" },
];

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/vendor/")
  );
}

function isProductImage(url) {
  return PRODUCT_IMAGE.test(url.pathname);
}

function isStorable(response) {
  return response.ok && !response.redirected;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGES_CACHE);
      await cache.add(OFFLINE_PAGE).catch(() => undefined);
      // Les appareils restés en v1 ne doivent pas attendre un appui sur « Mettre à jour ».
      if ((await caches.keys()).includes("boutik-pages-v1")) await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("boutik-") && !CACHES.includes(name))
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data && data.type === "SKIP_WAITING") {
    self.skipWaiting();
  } else if (data && data.type === "WARM") {
    event.waitUntil(
      warm(data.build, data.routes, data.publicRoutes).then((ok) =>
        event.ports[0]?.postMessage({ ok }),
      ),
    );
  }
});

/** Les fichiers de /_next/static cités par une page, une réponse RSC ou une feuille de style. */
function assetsIn(text, base) {
  const found = new Set();
  for (const match of text.matchAll(/static\/[\w\-.~%/[\]@()]+?\.(?:js|css|woff2)/g)) {
    found.add(`/_next/${match[0]}`);
  }
  if (base.endsWith(".css")) {
    for (const match of text.matchAll(/url\(["']?(\.\.\/[^"')]+)/g)) {
      found.add(new URL(match[1], new URL(base, self.location.origin)).pathname);
    }
  }
  return found;
}

async function warmAsset(path, seen) {
  if (seen.has(path)) return true;
  seen.add(path);
  const cache = await caches.open(STATIC_CACHE);
  let response = await cache.match(path);
  if (!response) {
    response = await fetch(path);
    if (!isStorable(response)) return false;
    await cache.put(path, response.clone());
  }
  if (!path.endsWith(".css")) return true;
  const inner = [...assetsIn(await response.text(), path)];
  await Promise.all(inner.map((asset) => warmAsset(asset, seen).catch(() => false)));
  return true;
}

async function warmRoute(path, seen, isPublic) {
  const credentials = isPublic ? "omit" : "same-origin";
  const [html, rsc] = await Promise.all([
    fetch(path, { credentials, cache: "no-cache" }),
    fetch(`${path}?_rsc`, { credentials, cache: "no-cache", headers: { RSC: "1" } }),
  ]);
  if (!isStorable(html) || !isStorable(rsc)) return false;
  const texts = await Promise.all([html.clone().text(), rsc.clone().text()]);
  const assets = [...assetsIn(texts.join("\n"), path)];
  // Un nom repéré à tort dans le texte ne doit pas faire échouer la page.
  await Promise.all(assets.map((asset) => warmAsset(asset, seen).catch(() => false)));
  const [pages, flights] = await Promise.all([
    caches.open(PAGES_CACHE),
    caches.open(RSC_CACHE),
  ]);
  await Promise.all([pages.put(path, html), flights.put(path, rsc)]);
  return true;
}

let warming = null;

/** Garde toutes les pages de l'application, une fois par version déployée. */
function warm(build, routes, publicRoutes) {
  warming ??= (async () => {
    const pages = await caches.open(PAGES_CACHE);
    const done = await pages.match(WARMED_KEY);
    if (done && (await done.text()) === build) return true;
    const seen = new Set();
    const queue = [
      ...routes.map((path) => ({ path, isPublic: false })),
      ...publicRoutes.map((path) => ({ path, isPublic: true })),
    ];
    let complete = true;
    // Quatre pages à la fois : assez rapide, sans étouffer une connexion faible.
    const worker = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const ok = await warmRoute(next.path, seen, next.isPublic).catch(() => false);
        complete = complete && ok;
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    if (complete) await pages.put(WARMED_KEY, new Response(build));
    return complete;
  })().finally(() => {
    warming = null;
  });
  return warming;
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (isStorable(response)) await cache.put(request, response.clone());
  return response;
}

/** Photo de produit : la copie gardée d'abord ; une nouvelle version de la photo remplace l'ancienne. */
async function imageResponse(request) {
  const cache = await caches.open(IMAGES_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (isStorable(response)) {
    const path = new URL(request.url).pathname;
    for (const old of await cache.keys()) {
      if (new URL(old.url).pathname === path) await cache.delete(old);
    }
    await cache.put(request, response.clone());
  }
  return response;
}

/** Réseau là mais muet : au bout de ce délai, la copie gardée répond à sa place. */
const SLOW_AFTER_MS = 6000;

function unlessSlow(network, copy) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(async () => {
      const hit = await copy();
      if (hit) resolve(hit);
    }, SLOW_AFTER_MS);
    network.then(
      (response) => {
        clearTimeout(timer);
        resolve(response);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function pageResponse(request, url) {
  const cache = await caches.open(PAGES_CACHE);
  try {
    const network = fetch(request).then(async (response) => {
      if (isStorable(response)) await cache.put(url.pathname, response.clone());
      return response;
    });
    return await unlessSlow(network, () =>
      cache.match(url.pathname, { ignoreVary: true }),
    );
  } catch {
    const hit = await cache.match(url.pathname, { ignoreVary: true });
    if (hit) return hit;
    if (url.pathname === "/") return Response.redirect(new URL("/accueil", url), 302);
    for (const { pattern, target } of DETAIL_PAGES) {
      const id = pattern.exec(url.pathname)?.[1];
      if (id) return Response.redirect(new URL(`${target}?id=${id}`, url), 302);
    }
    return (await cache.match(OFFLINE_PAGE, { ignoreVary: true })) ?? Response.error();
  }
}

async function flightResponse(request, url) {
  // Un préchargement peut attendre ou échouer sans dommage ; seule une vraie navigation prend la copie.
  if (
    request.headers.get("Next-Router-Prefetch") ||
    request.headers.get("Next-Router-Segment-Prefetch")
  ) {
    return fetch(request);
  }
  const copy = async () => {
    const cache = await caches.open(RSC_CACHE);
    const hit = await cache.match(url.pathname, { ignoreVary: true });
    // Réponse reconstruite : l'adresse de la copie (sans `_rsc`) ne doit pas passer pour une redirection.
    return hit && new Response(hit.body, { status: hit.status, headers: hit.headers });
  };
  try {
    return await unlessSlow(fetch(request), copy);
  } catch (error) {
    const hit = await copy();
    if (!hit) throw error;
    return hit;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isProductImage(url)) {
    event.respondWith(imageResponse(request));
    return;
  }
  if (url.pathname.startsWith("/api/")) return;
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(pageResponse(request, url));
  } else if (request.headers.get("RSC") === "1") {
    event.respondWith(flightResponse(request, url));
  }
});
