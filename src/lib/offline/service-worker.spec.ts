import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

type Listener = (event: unknown) => void;

const keyOf = (request: string | { url: string }) =>
  typeof request === "string" ? request : new URL(request.url).pathname;

function page(body: string, init: { redirected?: boolean } = {}): Response {
  const response = new Response(body);
  if (init.redirected) Object.defineProperty(response, "redirected", { value: true });
  return response;
}

function loadWorker(existing: string[] = ["boutik-static-v0", "autre"]) {
  const listeners: Record<string, Listener> = {};
  const store = new Map<string, Map<string, Response>>();
  const cacheFor = (name: string) => {
    if (!store.has(name)) store.set(name, new Map());
    const entries = store.get(name) as Map<string, Response>;
    return {
      add: async (url: string) => void entries.set(url, new Response(url)),
      put: async (request: string | { url: string }, response: Response) =>
        void entries.set(keyOf(request), response),
      match: async (request: string | { url: string }) =>
        entries.get(keyOf(request))?.clone(),
      keys: async () =>
        [...entries.keys()].map((url) => ({ url: `https://app.test${url}` })),
      delete: async (request: string | { url: string }) => entries.delete(keyOf(request)),
    };
  };
  const caches = {
    open: async (name: string) => cacheFor(name),
    keys: async () => [...store.keys(), ...existing],
    delete: vi.fn(async () => true),
  };
  const self = {
    addEventListener: (type: string, fn: Listener) => void (listeners[type] = fn),
    location: { origin: "https://app.test" },
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn(async () => undefined) },
  };
  const fetchMock = vi.fn();
  const code = readFileSync(join(process.cwd(), "public/sw.js"), "utf8");
  new Function("self", "caches", "fetch", code)(self, caches, fetchMock);

  async function run(type: "install" | "activate"): Promise<void> {
    let done: Promise<unknown> = Promise.resolve();
    listeners[type]?.({ waitUntil: (p: Promise<unknown>) => (done = p) });
    await done;
  }
  async function warm(routes: string[]): Promise<boolean> {
    let done: Promise<unknown> = Promise.resolve();
    const postMessage = vi.fn();
    listeners["message"]?.({
      data: { type: "WARM", build: "b1", routes, publicRoutes: [] },
      ports: [{ postMessage }],
      waitUntil: (p: Promise<unknown>) => (done = p),
    });
    await done;
    return (postMessage.mock.calls[0]?.[0] as { ok: boolean }).ok;
  }
  function get(
    path: string,
    init: { mode?: string; headers?: Record<string, string> } = {},
  ) {
    const event = fetchEvent(`https://app.test${path}`, init);
    listeners["fetch"]?.(event.event);
    return event.respondWith.mock.calls[0]?.[0] as Promise<Response>;
  }
  return { listeners, self, caches, fetchMock, store, run, warm, get };
}

function fetchEvent(
  url: string,
  init: { method?: string; mode?: string; headers?: Record<string, string> } = {},
) {
  const respondWith = vi.fn();
  return {
    respondWith,
    event: {
      request: {
        url,
        method: init.method ?? "GET",
        mode: init.mode ?? "cors",
        headers: new Headers(init.headers),
      },
      respondWith,
    },
  };
}

describe("service worker", () => {
  it("ne touche jamais à /api/ ni aux envois", () => {
    const { listeners } = loadWorker();
    const api = fetchEvent("https://app.test/api/sales");
    listeners["fetch"]?.(api.event);
    const post = fetchEvent("https://app.test/accueil", { method: "POST" });
    listeners["fetch"]?.(post.event);
    expect(api.respondWith).not.toHaveBeenCalled();
    expect(post.respondWith).not.toHaveBeenCalled();
  });

  it("garde les photos des produits pour toujours, cache d'abord, même sans réseau", async () => {
    const { get, fetchMock } = loadWorker();
    const photo = "/api/products/11111111-1111-4111-8111-111111111111/image?v=abc";
    fetchMock.mockResolvedValueOnce(page("octets"));
    await get(photo);
    fetchMock.mockRejectedValueOnce(new Error("hors ligne"));
    expect(await (await get(photo)).text()).toBe("octets");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("ne garde pas une réponse en erreur pour une photo", async () => {
    const { get, fetchMock } = loadWorker();
    const photo = "/api/products/11111111-1111-4111-8111-111111111111/image?v=abc";
    fetchMock.mockResolvedValueOnce(new Response("non", { status: 404 }));
    await get(photo);
    fetchMock.mockResolvedValueOnce(page("octets"));
    expect(await (await get(photo)).text()).toBe("octets");
  });

  it("garde les fichiers fixes et les rend sans réseau", async () => {
    const { get, fetchMock } = loadWorker();
    fetchMock.mockResolvedValueOnce(page("copie"));
    await get("/_next/static/a.js");
    expect(await (await get("/_next/static/a.js")).text()).toBe("copie");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sert la dernière page vue quand le réseau tombe, quels que soient ses paramètres", async () => {
    const { get, fetchMock } = loadWorker();
    fetchMock.mockResolvedValueOnce(page("page vue"));
    await get("/stock", { mode: "navigate" });
    fetchMock.mockRejectedValueOnce(new Error("hors ligne"));
    expect(await (await get("/stock?tri=nom", { mode: "navigate" })).text()).toBe(
      "page vue",
    );
  });

  it("ne garde jamais une réponse redirigée", async () => {
    const { get, fetchMock, store } = loadWorker();
    fetchMock.mockResolvedValueOnce(page("connexion", { redirected: true }));
    await get("/accueil", { mode: "navigate" });
    expect(store.get("boutik-pages-v2")?.has("/accueil")).toBe(false);
  });

  it("préchauffe le HTML, la réponse RSC et les fichiers de chaque page", async () => {
    const { warm, fetchMock, store } = loadWorker();
    fetchMock.mockImplementation(async (path: string, init?: { headers?: object }) =>
      path.startsWith("/_next/")
        ? page("js")
        : page(
            init?.headers ? "rsc" : '<script src="/_next/static/chunks/p.js"></script>',
          ),
    );
    expect(await warm(["/produits"])).toBe(true);
    expect(store.get("boutik-pages-v2")?.has("/produits")).toBe(true);
    expect(store.get("boutik-rsc-v2")?.has("/produits")).toBe(true);
    expect(store.get("boutik-static-v2")?.has("/_next/static/chunks/p.js")).toBe(true);
  });

  it("un préchauffage sans session ne garde rien et sera refait", async () => {
    const { warm, fetchMock, store } = loadWorker();
    fetchMock.mockImplementation(async () => page("connexion", { redirected: true }));
    expect(await warm(["/produits"])).toBe(false);
    expect(store.get("boutik-pages-v2")?.has("/produits") ?? false).toBe(false);
  });

  it("rend la réponse RSC gardée quand le réseau tombe, sans tenir compte de _rsc", async () => {
    const { warm, get, fetchMock } = loadWorker();
    fetchMock.mockImplementation(async (_path, init?: { headers?: object }) =>
      page(init?.headers ? "rsc complet" : "html"),
    );
    await warm(["/produits"]);
    fetchMock.mockRejectedValue(new Error("hors ligne"));
    const response = await get("/produits?_rsc=abc12", { headers: { RSC: "1" } });
    expect(await response.text()).toBe("rsc complet");
  });

  it("ne garde pas une réponse RSC de navigation (elle est partielle)", async () => {
    const { get, fetchMock, store } = loadWorker();
    fetchMock.mockResolvedValueOnce(page("partiel"));
    await get("/produits?_rsc=x", { headers: { RSC: "1" } });
    expect(store.get("boutik-rsc-v2")?.has("/produits") ?? false).toBe(false);
  });

  it.each([
    ["/ventes/abc-123", "https://app.test/ventes/detail?id=abc-123"],
    ["/produits/p9", "https://app.test/produits/fiche?id=p9"],
  ])("hors ligne, %s passe par sa page statique", async (path, target) => {
    const { get, fetchMock } = loadWorker();
    fetchMock.mockRejectedValue(new Error("hors ligne"));
    const response = await get(path, { mode: "navigate" });
    expect(response.headers.get("location")).toBe(target);
  });

  it("une page jamais gardée affiche « besoin d'Internet »", async () => {
    const { run, get, fetchMock } = loadWorker();
    await run("install");
    fetchMock.mockRejectedValue(new Error("hors ligne"));
    const response = await get("/depenses/d1/historique", { mode: "navigate" });
    expect(await response.text()).toBe("/hors-ligne.html");
  });

  it("remplace la v1 sans attendre, mais pas les versions suivantes", async () => {
    const fresh = loadWorker([]);
    await fresh.run("install");
    expect(fresh.self.skipWaiting).not.toHaveBeenCalled();
    const old = loadWorker(["boutik-pages-v1"]);
    await old.run("install");
    expect(old.self.skipWaiting).toHaveBeenCalledTimes(1);
  });

  it("n'active une nouvelle version que sur demande de l'application", () => {
    const { listeners, self } = loadWorker();
    listeners["message"]?.({ data: { type: "AUTRE" } });
    expect(self.skipWaiting).not.toHaveBeenCalled();
    listeners["message"]?.({ data: { type: "SKIP_WAITING" } });
    expect(self.skipWaiting).toHaveBeenCalledTimes(1);
  });

  it("efface les anciens caches de Boutik, pas ceux des autres", async () => {
    const { listeners, caches } = loadWorker();
    let done: Promise<unknown> = Promise.resolve();
    listeners["activate"]?.({ waitUntil: (p: Promise<unknown>) => (done = p) });
    await done;
    expect(caches.delete).toHaveBeenCalledWith("boutik-static-v0");
    expect(caches.delete).not.toHaveBeenCalledWith("autre");
  });
});
