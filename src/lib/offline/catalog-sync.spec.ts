import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, pageOf, stubApi } from "@/test/fake-api";
import { CATALOG_SYNCED_AT, syncCatalog } from "./catalog-sync";
import { BoutiqueDb } from "./db";
import { loadCatalogIndex, readCatalogSyncedAt } from "./local-catalog";

const units = [
  { id: "u-piece", code: "PIECE", nom: "pièce", decimale: false, actif: true },
  { id: "u-kg", code: "KG", nom: "kg", decimale: true, actif: true },
];
const categories = [
  { id: "c1", nom: "Hygiène", actif: true, produits: 2 },
  { id: "c2", nom: "Ancienne", actif: false, produits: 0 },
];

function item(n: number, extra: Record<string, unknown> = {}) {
  return {
    id: `p${n}`,
    nom: `Produit ${n}`,
    unitId: "u-piece",
    categoryId: n % 2 === 0 ? "c1" : null,
    supplierId: null,
    prixVente: 1000 * n,
    seuilAlerte: 5,
    codeBarres: `600000000000${n}`,
    stock: n * 10,
    conditionnements:
      n === 1
        ? [
            {
              id: "k1",
              nom: "Carton",
              quantiteBase: 24,
              prixVente: 58000,
              prixMin: null,
              codeBarres: "6009999999990",
            },
          ]
        : [],
    ...extra,
  };
}

const NOW = new Date("2026-12-01T10:30:00.000Z");

describe("syncCatalog", () => {
  let db: BoutiqueDb;

  beforeEach(() => {
    db = new BoutiqueDb(`test-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await db.delete();
  });

  function api3(pages: Record<number, Response | unknown[]>, total: number) {
    return stubApi({
      "GET /api/units": units,
      "GET /api/categories": categories,
      "GET /api/products/catalog": (call) => {
        const page = Number(new URL(call.url, "http://x").searchParams.get("page"));
        const result = pages[page];
        return result instanceof Response
          ? result
          : pageOf(result ?? [], { page, total, limit: 2 });
      },
    });
  }

  it("garde l’ordre des unités voulu par le profil de la boutique (et rien d’ajouté sans ordre)", async () => {
    stubApi({
      "GET /api/units": [
        { ...units[0], ordre: 1 },
        { ...units[1], ordre: 2 },
        { id: "u-sac", code: "SAC", nom: "sac", decimale: false, actif: true },
      ],
      "GET /api/categories": categories,
      "GET /api/products/catalog": () => pageOf([], { page: 1, total: 0, limit: 2 }),
    });

    await syncCatalog(db, () => NOW);

    expect(await db.units.get("u-piece")).toEqual({
      id: "u-piece",
      nom: "pièce",
      decimale: false,
      actif: true,
      ordre: 1,
    });
    expect(await db.units.get("u-sac")).toEqual({
      id: "u-sac",
      nom: "sac",
      decimale: false,
      actif: true,
    });
  });

  it("copie les produits, conditionnements, stock, unités et catégories de toutes les pages", async () => {
    const { calls } = api3({ 1: [item(1), item(2)], 2: [item(3)] }, 3);

    const result = await syncCatalog(db, () => NOW);

    expect(result).toEqual({ products: 3 });
    expect(await db.products.count()).toBe(3);
    expect(await db.packagings.toArray()).toEqual([
      {
        id: "k1",
        productId: "p1",
        nom: "Carton",
        quantiteBase: 24,
        prixVente: 58000,
        prixMin: null,
        prixMinGros: null,
        codeBarres: "6009999999990",
        actif: true,
      },
    ]);
    expect(await db.stock.get("p3")).toEqual({ productId: "p3", quantite: 30 });
    expect(await db.units.count()).toBe(2);
    expect(await db.categories.toArray()).toEqual([
      { id: "c1", nom: "Hygiène", actif: true },
      { id: "c2", nom: "Ancienne", actif: false },
    ]);
    expect((await db.meta.get(CATALOG_SYNCED_AT))?.value).toBe(NOW.toISOString());
    expect(calls.filter((c) => c.url.startsWith("/api/products/catalog")).length).toBe(2);
  });

  it("demande les pages de 500, la limite maximale de l'API", async () => {
    const { calls } = api3({ 1: [item(1)] }, 1);

    await syncCatalog(db, () => NOW);

    const catalogCall = calls.find((c) => c.url.startsWith("/api/products/catalog"));
    expect(new URL(catalogCall?.url ?? "", "http://x").searchParams.get("limit")).toBe(
      "500",
    );
  });

  it("un vendeur ne reçoit pas les coûts, donc l'appareil ne les copie jamais (SYN-04)", async () => {
    api3({ 1: [item(1), item(2)] }, 2);

    await syncCatalog(db, () => NOW);

    for (const product of await db.products.toArray()) {
      expect(product).not.toHaveProperty("prixAchat");
      expect(product).not.toHaveProperty("coutRevient");
      expect(product.prixVente).toBeGreaterThan(0);
    }
  });

  it("un administrateur garde ses coûts", async () => {
    api3({ 1: [item(1, { prixAchat: 700, coutRevient: 650 })] }, 1);

    await syncCatalog(db, () => NOW);

    expect(await db.products.get("p1")).toMatchObject({
      prixAchat: 700,
      coutRevient: 650,
    });
  });

  it("remplace entièrement l'ancienne copie : un produit retiré du serveur disparaît", async () => {
    api3({ 1: [item(1), item(2)] }, 2);
    await syncCatalog(db, () => NOW);

    api3({ 1: [item(2)] }, 1);
    await syncCatalog(db, () => new Date("2026-12-01T11:00:00.000Z"));

    expect((await db.products.toArray()).map((p) => p.id)).toEqual(["p2"]);
    expect(await db.packagings.count()).toBe(0);
    expect(await db.stock.count()).toBe(1);
    expect(await readCatalogSyncedAt(db)).toBe("2026-12-01T11:00:00.000Z");
  });

  it("si le réseau lâche à la page 2, l'ancienne copie reste intacte", async () => {
    api3({ 1: [item(1), item(2)] }, 2);
    await syncCatalog(db, () => NOW);

    api3(
      {
        1: [item(7), item(8)],
        2: apiError(503, "BACKEND_UNREACHABLE", "Le serveur ne répond pas."),
      },
      3,
    );
    await expect(
      syncCatalog(db, () => new Date("2026-12-02T00:00:00.000Z")),
    ).rejects.toBeDefined();

    expect((await db.products.toArray()).map((p) => p.id).sort()).toEqual(["p1", "p2"]);
    expect(await readCatalogSyncedAt(db)).toBe(NOW.toISOString());
  });

  it("une réponse au mauvais format est refusée et ne casse pas la copie existante", async () => {
    api3({ 1: [item(1)] }, 1);
    await syncCatalog(db, () => NOW);

    api3({ 1: [{ id: "x", nom: 5 }] }, 1);
    await expect(syncCatalog(db, () => NOW)).rejects.toBeDefined();

    expect(await db.products.count()).toBe(1);
  });
});

describe("loadCatalogIndex", () => {
  let db: BoutiqueDb;

  beforeEach(() => {
    db = new BoutiqueDb(`test-${crypto.randomUUID()}`);
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await db.delete();
  });

  it("n'existe pas tant que le catalogue n'a jamais été copié", async () => {
    expect(await loadCatalogIndex(db)).toBeNull();
    expect(await readCatalogSyncedAt(db)).toBeNull();
  });

  it("retrouve un produit et le produit d'un carton après la copie, sans réseau", async () => {
    stubApi({
      "GET /api/units": units,
      "GET /api/categories": categories,
      "GET /api/products/catalog": pageOf([item(1), item(2)], { page: 1, total: 2 }),
    });
    await syncCatalog(db, () => NOW);
    // Le réseau est coupé : plus aucune réponse prévue, tout vient de l'appareil.
    stubApi({});

    const index = await loadCatalogIndex(db);

    expect(index?.size).toBe(2);
    expect(index?.findByBarcode("6009999999990")).toMatchObject({
      product: { id: "p1" },
      packaging: { nom: "Carton", quantiteBase: 24 },
    });
    expect(index?.findByBarcode("6000000000002")?.product.nom).toBe("Produit 2");
    expect(index?.query({ search: "produit 2" }).total).toBe(1);
  });

  it("reconstruit l'index quand une nouvelle copie arrive", async () => {
    stubApi({
      "GET /api/units": units,
      "GET /api/categories": categories,
      "GET /api/products/catalog": pageOf([item(1)], { page: 1, total: 1 }),
    });
    await syncCatalog(db, () => NOW);
    const before = await loadCatalogIndex(db);
    expect(before?.size).toBe(1);
    expect(await loadCatalogIndex(db)).toBe(before);

    stubApi({
      "GET /api/units": units,
      "GET /api/categories": categories,
      "GET /api/products/catalog": pageOf([item(1), item(2), item(3)], {
        page: 1,
        total: 3,
      }),
    });
    await syncCatalog(db, () => new Date("2026-12-01T12:00:00.000Z"));

    expect((await loadCatalogIndex(db))?.size).toBe(3);
  });
});
