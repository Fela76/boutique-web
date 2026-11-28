import { beforeEach, describe, expect, it, vi } from "vitest";
import { refreshSession, resetRefreshMemory } from "./refresh-session";

const tokens = {
  success: true,
  data: {
    accessToken: "acces",
    accessTokenExpiresIn: 900,
    refreshToken: "suivant",
    refreshTokenExpiresAt: "2026-12-23T10:00:00.000Z",
    user: {
      id: "u1",
      nom: "Mariam",
      role: "VENDEUR",
      boutiqueId: "b1",
      deviceId: null,
      mustChangePassword: false,
      permissions: ["sales.create"],
    },
  },
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("refreshSession", () => {
  beforeEach(() => {
    resetRefreshMemory();
    process.env.BACKEND_URL = "http://api.test";
  });

  it("partage un seul appel entre plusieurs demandes simultanées", async () => {
    const fetcher = vi.fn(() => Promise.resolve(jsonResponse(200, tokens)));
    const [a, b, c] = await Promise.all([
      refreshSession("jeton", fetcher),
      refreshSession("jeton", fetcher),
      refreshSession("jeton", fetcher),
    ]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
    expect(c.status).toBe("ok");
  });

  it("renvoie 'refused' quand l'API refuse le jeton", async () => {
    const fetcher = vi.fn(() => Promise.resolve(jsonResponse(401, { success: false })));
    expect((await refreshSession("mort", fetcher)).status).toBe("refused");
  });

  it("renvoie 'unavailable' quand l'API est injoignable", async () => {
    const fetcher = vi.fn(() => Promise.reject(new Error("ECONNREFUSED")));
    expect((await refreshSession("x", fetcher)).status).toBe("unavailable");
  });

  it("filtre une permission inconnue au lieu d'échouer", async () => {
    const avecInconnue = {
      ...tokens,
      data: {
        ...tokens.data,
        user: { ...tokens.data.user, permissions: ["sales.create", "futur.truc"] },
      },
    };
    const fetcher = vi.fn(() => Promise.resolve(jsonResponse(200, avecInconnue)));
    const result = await refreshSession("y", fetcher);
    expect(result.status === "ok" && result.tokens.user.permissions).toEqual([
      "sales.create",
    ]);
  });
});
