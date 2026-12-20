import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { syncCatalog } from "@/lib/offline/catalog-sync";
import { getDb } from "@/lib/offline/db";
import { resetCatalogIndex } from "@/lib/offline/local-catalog";
import { pageOf, stubApi } from "@/test/fake-api";
import type { ProductsApiQuery } from "../lib/list-query";
import { localPackagings, localProduct, localProductsPage } from "./local";

const items = [
  {
    id: "p1",
    nom: "Savon Lux 125 g",
    unitId: "u-piece",
    categoryId: "c-hyg",
    supplierId: null,
    prixVente: 2500,
    prixMin: null,
    seuilAlerte: 5,
    codeBarres: "6001234567890",
    stock: 34,
    conditionnements: [
      {
        id: "k1",
        nom: "Carton",
        quantiteBase: 24,
        prixVente: 58000,
        prixMin: null,
        codeBarres: "6009999999990",
      },
      {
        id: "k2",
        nom: "Pack",
        quantiteBase: 6,
        prixVente: null,
        prixMin: null,
        codeBarres: null,
      },
    ],
  },
  {
    id: "p2",
    nom: "Riz en vrac",
    unitId: "u-kg",
    categoryId: null,
    supplierId: "s1",
    prixVente: 12000,
    prixMin: null,
    seuilAlerte: 10,
    codeBarres: null,
    stock: 3.5,
    conditionnements: [],
  },
];

const base: ProductsApiQuery = { actif: true, sortBy: "nom", sortOrder: "asc" };

async function clearDevice(): Promise<void> {
  const db = getDb();
  await Promise.all(
    [db.products, db.packagings, db.stock, db.units, db.categories, db.meta].map((t) =>
      t.clear(),
    ),
  );
  resetCatalogIndex();
}

async function seed(extra: Record<string, unknown> = {}): Promise<void> {
  const rows = items.map((item, n) => (n === 0 ? { ...item, ...extra } : item));
  stubApi({
    "GET /api/units": [
      { id: "u-piece", code: "PIECE", nom: "pièce", decimale: false, actif: true },
      { id: "u-kg", code: "KG", nom: "kg", decimale: true, actif: true },
    ],
    "GET /api/categories": [{ id: "c-hyg", nom: "Hygiène", actif: true, produits: 1 }],
    "GET /api/products/catalog": pageOf(rows, { page: 1, total: rows.length }),
  });
  await syncCatalog(getDb());
}

describe("copie locale présentée comme l'API", () => {
  beforeEach(clearDevice);
  afterEach(() => vi.unstubAllGlobals());

  it("sans copie sur l'appareil : rien, pour que l'erreur réseau reste visible", async () => {
    expect(await localProductsPage(base, 1)).toBeNull();
    expect(await localProduct("p1")).toBeNull();
    expect(await localPackagings("p1")).toBeNull();
  });

  it("donne un produit avec son unité, sa catégorie, son stock et son état", async () => {
    await seed();

    const savon = await localProduct("p1");
    const riz = await localProduct("p2");

    expect(savon).toMatchObject({
      id: "p1",
      nom: "Savon Lux 125 g",
      unite: { nom: "pièce", decimale: false },
      categorie: { id: "c-hyg", nom: "Hygiène" },
      prixVente: 2500,
      prixMin: null,
      stock: 34,
      etatStock: "NORMAL",
      codeBarres: "6001234567890",
      actif: true,
    });
    expect(riz).toMatchObject({
      unite: { nom: "kg", decimale: true },
      categorie: null,
      fournisseurId: "s1",
      stock: 3.5,
      etatStock: "FAIBLE",
    });
  });

  it("ne fabrique jamais de coût : sans permission, les champs sont absents, pas à zéro", async () => {
    await seed();

    const savon = await localProduct("p1");

    expect(savon).not.toHaveProperty("prixAchat");
    expect(savon).not.toHaveProperty("coutRevient");
  });

  it("garde les coûts de l'administrateur", async () => {
    await seed({ prixAchat: 1800, coutRevient: 2000 });

    expect(await localProduct("p1")).toMatchObject({
      prixAchat: 1800,
      coutRevient: 2000,
    });
  });

  it("donne les conditionnements avec le prix par unité qui en découle", async () => {
    await seed();

    expect(await localPackagings("p1")).toEqual([
      {
        id: "k2",
        nom: "Pack",
        quantiteBase: 6,
        prixVente: null,
        prixMin: null,
        prixGros: null,
        prixMinGros: null,
        prixParUnite: null,
        codeBarres: null,
      },
      {
        id: "k1",
        nom: "Carton",
        quantiteBase: 24,
        prixVente: 58000,
        prixMin: null,
        prixGros: null,
        prixMinGros: null,
        prixParUnite: 2417,
        codeBarres: "6009999999990",
      },
    ]);
    expect(await localPackagings("p2")).toEqual([]);
    expect(await localPackagings("inconnu")).toBeNull();
  });

  it("liste les produits comme une page de l'API", async () => {
    await seed();

    const page = await localProductsPage(base, 1);

    expect(page?.items.map((p) => p.nom)).toEqual(["Riz en vrac", "Savon Lux 125 g"]);
    expect(page?.meta).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 });
  });

  it("filtre et trie comme l'API : recherche, catégorie, état du stock, prix", async () => {
    await seed();

    const names = async (query: Partial<ProductsApiQuery>) =>
      (await localProductsPage({ ...base, ...query }, 1))?.items.map((p) => p.nom);

    expect(await names({ search: "lux" })).toEqual(["Savon Lux 125 g"]);
    expect(await names({ search: "6009999999990" })).toEqual(["Savon Lux 125 g"]);
    expect(await names({ categoryId: "c-hyg" })).toEqual(["Savon Lux 125 g"]);
    expect(await names({ etatStock: "FAIBLE" })).toEqual(["Riz en vrac"]);
    expect(await names({ sortBy: "prixVente", sortOrder: "desc" })).toEqual([
      "Riz en vrac",
      "Savon Lux 125 g",
    ]);
  });

  it("découpe en pages de 20", async () => {
    await seed();

    const second = await localProductsPage(base, 2);

    expect(second?.items).toEqual([]);
    expect(second?.meta).toMatchObject({ page: 2, total: 2 });
  });

  it("les produits désactivés ne sont pas dans la copie : leur liste est vide", async () => {
    await seed();

    const page = await localProductsPage({ ...base, actif: false }, 1);

    expect(page?.items).toEqual([]);
    expect(page?.meta.total).toBe(0);
  });
});
