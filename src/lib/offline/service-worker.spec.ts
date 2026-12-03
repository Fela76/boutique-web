import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

type Listener = (event: unknown) => void;

function loadWorker() {
  const listeners: Record<string, Listener> = {};
  const store = new Map<string, Map<string, unknown>>();
  const cacheFor = (name: string) => {
    if (!store.has(name)) store.set(name, new Map());
    const entries = store.get(name) as Map<string, unknown>;
    return {
      add: async (url: string) => void entries.set(url, "page"),
      put: async (request: { url: string }, response: unknown) =>
        void entries.set(new URL(request.url).pathname, response),
      match: async (request: { url: string }) =>
        entries.get(new URL(request.url).pathname),
    };
  };
  const caches = {
    open: async (name: string) => cacheFor(name),
    keys: async () => [...store.keys(), "boutik-static-v0", "autre"],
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
  return { listeners, self, caches, fetchMock };
}

function fetchEvent(url: string, init: { method?: string; mode?: string } = {}) {
  const respondWith = vi.fn();
  return {
    respondWith,
    event: {
      request: { url, method: init.method ?? "GET", mode: init.mode ?? "cors" },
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

  it("garde les fichiers fixes et les rend sans réseau", async () => {
    const { listeners, fetchMock } = loadWorker();
    fetchMock.mockResolvedValueOnce({ ok: true, clone: () => "copie" });
    const first = fetchEvent("https://app.test/_next/static/a.js");
    listeners["fetch"]?.(first.event);
    await first.respondWith.mock.calls[0]?.[0];
    const second = fetchEvent("https://app.test/_next/static/a.js");
    listeners["fetch"]?.(second.event);
    expect(await second.respondWith.mock.calls[0]?.[0]).toBe("copie");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sert la dernière page vue quand le réseau tombe", async () => {
    const { listeners, fetchMock } = loadWorker();
    fetchMock.mockResolvedValueOnce({ ok: true, clone: () => "page vue" });
    const online = fetchEvent("https://app.test/stock", { mode: "navigate" });
    listeners["fetch"]?.(online.event);
    await online.respondWith.mock.calls[0]?.[0];
    fetchMock.mockRejectedValueOnce(new Error("hors ligne"));
    const offline = fetchEvent("https://app.test/stock", { mode: "navigate" });
    listeners["fetch"]?.(offline.event);
    expect(await offline.respondWith.mock.calls[0]?.[0]).toBe("page vue");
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
