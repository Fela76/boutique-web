import { describe, expect, it } from "vitest";
import type { LocalPackaging, LocalProduct } from "@/lib/offline/db";
import { addToCart, newCartLine, setCartTarif, setLineTarif, setPrice } from "./cart";

const huile: LocalProduct = {
  id: "p1",
  nom: "Huile 1 L",
  categoryId: null,
  unitId: "u1",
  supplierId: null,
  prixVente: null,
  prixMin: 18_000,
  prixMinGros: 15_500,
  seuilAlerte: 5,
  codeBarres: null,
  actif: true,
};
const carton: LocalPackaging = {
  id: "c1",
  productId: "p1",
  nom: "Carton",
  quantiteBase: 12,
  prixVente: null,
  prixMin: 210_000,
  prixMinGros: 180_000,
  codeBarres: null,
  actif: true,
};
const bouteille = { nom: "bouteille", decimale: false };

describe("tarif d'une ligne", () => {
  it("une ligne naît au tarif du panier, avec le minimum de ce tarif", () => {
    expect(newCartLine(huile, bouteille, null)).toMatchObject({
      tarif: "DETAIL",
      prixMin: 18_000,
    });
    expect(newCartLine(huile, bouteille, null, "GROS")).toMatchObject({
      tarif: "GROS",
      prixMin: 15_500,
      minimums: { DETAIL: 18_000, GROS: 15_500 },
    });
    expect(newCartLine(huile, bouteille, carton, "GROS").prixMin).toBe(180_000);
  });

  it("un gros sans minimum prend le minimum détail", () => {
    const line = newCartLine({ ...huile, prixMinGros: null }, bouteille, null, "GROS");
    expect(line.prixMin).toBe(18_000);
  });

  it("changer le tarif du panier change le minimum, jamais le prix négocié", () => {
    const lines = setPrice([newCartLine(huile, bouteille, null)], "p1", 17_000);
    const gros = setCartTarif(lines, "GROS");
    expect(gros[0]).toMatchObject({
      tarif: "GROS",
      prixMin: 15_500,
      prixUnitaire: 17_000,
    });
  });

  it("le choix d'une ligne résiste au choix du panier, les autres suivent", () => {
    const a = newCartLine(huile, bouteille, null);
    const b = newCartLine(huile, bouteille, carton);
    const lines = setLineTarif(addToCart(addToCart([], a), b), "p1", "GROS");
    const detail = setCartTarif(lines, "DETAIL");
    expect(detail.find((l) => l.key === "p1")?.tarif).toBe("GROS");
    expect(detail.find((l) => l.key === "p1|c1")?.tarif).toBe("DETAIL");
    const gros = setCartTarif(detail, "GROS");
    expect(gros.every((l) => l.tarif === "GROS")).toBe(true);
  });
});
