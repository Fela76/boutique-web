import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { BoutiqueDb } from "@/lib/offline/db";
import { cartFromSale } from "./correction";

let db: BoutiqueDb;
beforeEach(async () => {
  db = new BoutiqueDb(`correction-${Math.random()}`);
  await db.units.put({ id: "u", nom: "pièce", decimale: false, actif: true });
  await db.products.put({
    id: "p1",
    nom: "Savon",
    categoryId: null,
    unitId: "u",
    supplierId: null,
    prixVente: 2500,
    prixMin: null,
    seuilAlerte: 1,
    codeBarres: null,
    actif: true,
  });
  await db.packagings.put({
    id: "k1",
    productId: "p1",
    nom: "Carton",
    quantiteBase: 24,
    prixVente: 50000,
    prixMin: null,
    codeBarres: null,
    actif: true,
  });
});

describe("cartFromSale", () => {
  it("remet les articles, quantités et prix de la vente, en carton ou à l'unité", async () => {
    const { lines, missing } = await cartFromSale(db, [
      { productId: "p1", quantiteSaisie: 3, quantite: 3, prixUnitaire: 2000 },
      { productId: "p1", quantiteSaisie: 2, quantite: 48, prixUnitaire: 48000 },
    ]);

    expect(missing).toBe(0);
    expect(lines).toMatchObject([
      { productId: "p1", packagingId: null, quantiteSaisie: 3, prixUnitaire: 2000 },
      { productId: "p1", packagingId: "k1", quantiteSaisie: 2, prixUnitaire: 48000 },
    ]);
  });

  it("compte ce qui n'existe plus sur l'appareil", async () => {
    const { lines, missing } = await cartFromSale(db, [
      { productId: "inconnu", quantiteSaisie: 1, quantite: 1, prixUnitaire: 100 },
      { productId: "p1", quantiteSaisie: 1, quantite: 7, prixUnitaire: 100 },
    ]);

    expect(lines).toHaveLength(0);
    expect(missing).toBe(2);
  });
});
