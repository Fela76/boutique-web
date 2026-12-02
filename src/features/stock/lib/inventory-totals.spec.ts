import { describe, expect, it } from "vitest";
import type { InventoryDetail, InventoryLine } from "../api/inventory-schemas";
import { withLine, withoutLine } from "./inventory-totals";

const line = (
  partial: Partial<InventoryLine> & { productId: string },
): InventoryLine => ({
  nom: "Produit",
  unite: "pièce",
  decimale: false,
  quantiteTheorique: 10,
  quantiteComptee: 10,
  ecart: 0,
  valeurEcart: 0,
  ...partial,
});

const base: InventoryDetail = {
  id: "i1",
  numero: "INV-001",
  statut: "EN_COURS",
  note: null,
  creePar: "Fodé",
  validePar: null,
  produits: 1,
  ecarts: null,
  valeurEcart: null,
  createdAt: "2026-12-02T09:00:00.000Z",
  valideLe: null,
  lignes: [line({ productId: "a", quantiteComptee: 8, ecart: -2, valeurEcart: -2000 })],
  nbEcarts: 1,
  totalEcart: -2000,
};

describe("withLine", () => {
  it("ajoute une nouvelle ligne en tête et recalcule les totaux", () => {
    const next = withLine(base, line({ productId: "b", ecart: 3, valeurEcart: 1500 }));

    expect(next.lignes.map((l) => l.productId)).toEqual(["b", "a"]);
    expect(next).toMatchObject({ produits: 2, nbEcarts: 2, totalEcart: -500 });
  });

  it("remplace une ligne qui existe déjà, à sa place, sans doublon", () => {
    const next = withLine(base, line({ productId: "a", ecart: 0, valeurEcart: 0 }));

    expect(next.lignes).toHaveLength(1);
    expect(next).toMatchObject({ produits: 1, nbEcarts: 0, totalEcart: 0 });
  });

  it("ne change pas la session d'origine", () => {
    withLine(base, line({ productId: "b" }));

    expect(base.lignes).toHaveLength(1);
  });
});

describe("withoutLine", () => {
  it("retire la ligne et recalcule", () => {
    const next = withoutLine(base, "a");

    expect(next.lignes).toEqual([]);
    expect(next).toMatchObject({ produits: 0, nbEcarts: 0, totalEcart: 0 });
  });

  it("un produit absent ne change rien", () => {
    expect(withoutLine(base, "zz").lignes).toHaveLength(1);
  });
});
