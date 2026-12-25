import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { applyCatalogEffect } from "./catalog-effects";
import { getDb } from "./db";
import { stockDeltas } from "./stock-effects";

afterEach(async () => {
  const db = getDb();
  await Promise.all([db.products.clear(), db.stock.clear()]);
});

describe("ajout rapide sans Internet", () => {
  it("un produit créé avec son stock de départ ajoute la quantité à ce produit", () => {
    const deltas = stockDeltas([
      { type: "product.quick-create", entityId: "p1", payload: { quantite: 30 } },
    ]);
    expect(deltas.get("p1")).toBe(30);
  });

  it("un arrivage ajoute la quantité en unité de base, pas en cartons", () => {
    const deltas = stockDeltas([
      {
        type: "stock.quick-add",
        entityId: "p1",
        payload: { productId: "p1", quantite: 5, packagingId: "c1" },
        local: { productId: "p1", quantiteBase: 60 },
      },
    ]);
    expect(deltas.get("p1")).toBe(60);
  });

  it("le produit créé existe tout de suite sur l'appareil, vendable", async () => {
    await applyCatalogEffect(getDb(), {
      type: "product.quick-create",
      entityId: "p1",
      payload: { nom: "Lait", unitId: "u1", quantite: 12, prixVente: 5000 },
    });
    const row = await getDb().products.get("p1");
    expect(row?.nom).toBe("Lait");
    expect(row?.prixVente).toBe(5000);
    expect(row?.actif).toBe(true);
  });
});
