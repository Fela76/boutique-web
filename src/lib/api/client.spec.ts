import { afterEach, describe, expect, it, vi } from "vitest";
import * as z from "zod";
import { api } from "./client";
import { ApiError } from "./errors";

function mockFetch(status: number, body: unknown): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        new Response(body === null ? null : JSON.stringify(body), {
          status,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    ),
  );
}

describe("api client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("renvoie data validée par le schéma", async () => {
    mockFetch(200, { success: true, data: { id: "a", extra: 1 }, meta: {} });
    const result = await api.get("/x", z.object({ id: z.string() }));
    // zod élimine les champs non déclarés.
    expect(result).toEqual({ id: "a" });
  });

  it("transforme une erreur de l'API en ApiError avec son code", async () => {
    mockFetch(422, {
      success: false,
      error: {
        statusCode: 422,
        code: "PAYMENT_EXCEEDS_DEBT",
        message: "Le client doit 15 000 GNF.",
        details: { resteDu: 15000 },
      },
    });
    const error = await api
      .post("/customers/c1/payments", {}, z.unknown())
      .catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("PAYMENT_EXCEEDS_DEBT");
    expect((error as ApiError).details).toEqual({ resteDu: 15000 });
  });

  it("garde tous les messages de validation", async () => {
    mockFetch(400, {
      success: false,
      error: { statusCode: 400, message: ["nom trop court", "rôle invalide"] },
    });
    const error = (await api.post("/users", {}, z.unknown()).catch((e) => e)) as ApiError;
    expect(error.messages).toEqual(["nom trop court", "rôle invalide"]);
  });

  it("signale une coupure réseau par le code NETWORK", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    );
    const error = (await api.get("/x", z.unknown()).catch((e) => e)) as ApiError;
    expect(error.code).toBe("NETWORK");
  });

  it("envoie un PUT avec son corps JSON", async () => {
    mockFetch(200, { success: true, data: [{ id: "k1" }], meta: {} });
    const result = await api.put(
      "/products/p1/packagings",
      { conditionnements: [] },
      z.array(z.object({ id: z.string() })),
    );
    expect(result).toEqual([{ id: "k1" }]);
    expect(fetch).toHaveBeenCalledWith(
      "/api/products/p1/packagings",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ conditionnements: [] }),
      }),
    );
  });

  it("envoie un fichier en multipart, sans forcer l'en-tête JSON", async () => {
    mockFetch(200, { success: true, data: { importes: 2 }, meta: {} });
    const form = new FormData();
    form.append("fichier", new Blob(["Nom;Unité;Prix"]), "produits.csv");

    const result = await api.postForm(
      "/products/import",
      form,
      z.object({ importes: z.number() }),
      { simulation: true },
    );

    expect(result).toEqual({ importes: 2 });
    const [url, init] = vi.mocked(fetch).mock.calls[0] ?? [];
    expect(url).toBe("/api/products/import?simulation=true");
    expect((init as RequestInit).body).toBe(form);
    expect((init as RequestInit).headers).toEqual({});
  });

  it("lit la pagination dans meta", async () => {
    mockFetch(200, {
      success: true,
      data: [{ id: "1" }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    const page = await api.getPage("/users", z.object({ id: z.string() }));
    expect(page.meta.total).toBe(1);
    expect(page.items).toHaveLength(1);
  });

  describe("session : un 401 est réessayé une fois", () => {
    const unauthorized = () =>
      new Response(
        JSON.stringify({
          success: false,
          error: { statusCode: 401, message: "Session expirée." },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      );
    const ok = () =>
      new Response(JSON.stringify({ success: true, data: { id: "a" }, meta: {} }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });

    it("perdant d'un renouvellement en parallèle : le second essai passe, sans déconnexion", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(unauthorized())
        .mockResolvedValueOnce(ok());
      vi.stubGlobal("fetch", fetchMock);

      const result = await api.get("/x", z.object({ id: z.string() }));

      expect(result).toEqual({ id: "a" });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const second = fetchMock.mock.calls[1]?.[1] as RequestInit;
      expect((second.headers as Record<string, string>)["x-session-retry"]).toBe("1");
    });

    it("session vraiment morte : deux essais, puis l'erreur 401 remonte", async () => {
      const fetchMock = vi.fn(() => Promise.resolve(unauthorized()));
      vi.stubGlobal("fetch", fetchMock);

      const error = (await api.get("/x", z.unknown()).catch((e) => e)) as ApiError;

      expect(error.status).toBe(401);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });
});
