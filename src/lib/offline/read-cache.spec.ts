import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as z from "zod";
import { api } from "@/lib/api/client";
import { claimReads, clearReads, keepRead, readKey, recallRead } from "./read-cache";

const answer = (data: unknown) =>
  Promise.resolve(
    new Response(JSON.stringify({ success: true, data }), {
      headers: { "Content-Type": "application/json" },
    }),
  );
const schema = z.object({ total: z.number() });

afterEach(async () => {
  vi.unstubAllGlobals();
  await clearReads();
});

describe("readKey", () => {
  it("ne dépend pas de l'ordre des paramètres", () => {
    expect(readKey("/api/stock?page=1&limit=20")).toBe(
      readKey("/api/stock?limit=20&page=1"),
    );
  });

  it.each(["/api/auth/me", "/api/sync/pull", "/api/products", "/api/reports/dashboard"])(
    "ne garde pas %s",
    (url) => {
      expect(readKey(url)).toBeNull();
    },
  );

  it("garde l'historique mais pas « Ventes du jour »", () => {
    expect(readKey("/api/sales?from=a&sortBy=date")).not.toBeNull();
    expect(readKey("/api/sales?from=a")).toBeNull();
  });
});

describe("lecture sans réseau", () => {
  it("rend la dernière réponse du serveur", async () => {
    vi.stubGlobal("fetch", () => answer({ total: 42 }));
    await api.get("/stock/summary", schema);
    await vi.waitFor(async () => {
      expect(await recallRead("/stock/summary?")).not.toBeNull();
    });
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    await expect(api.get("/stock/summary", schema)).resolves.toEqual({ total: 42 });
  });

  it("garde l'erreur quand rien n'a été copié", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    await expect(api.get("/purchases", schema)).rejects.toMatchObject({
      code: "NETWORK",
    });
  });

  it("ne masque pas un refus du serveur", async () => {
    await keepRead("/users?", { success: true, data: { total: 1 } });
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("{}", { status: 403 })));
    await expect(api.get("/users", schema)).rejects.toMatchObject({ status: 403 });
  });
});

describe("claimReads", () => {
  it("efface les copies d'un autre compte, garde celles du même", async () => {
    await claimReads("u-1");
    await keepRead("/users?", {});
    await claimReads("u-1");
    expect(await recallRead("/users?")).not.toBeNull();
    await claimReads("u-2");
    expect(await recallRead("/users?")).toBeNull();
  });
});
