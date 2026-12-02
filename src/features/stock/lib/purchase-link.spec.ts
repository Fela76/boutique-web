import { describe, expect, it } from "vitest";
import type { Reorder } from "../api/schemas";
import { purchaseHref } from "./purchase-link";

const unit = { id: "u", nom: "pièce", decimale: false };
const line = (productId: string, conditionnementId: string | null, quantite: number) => ({
  productId,
  nom: "Produit",
  unite: unit,
  stock: 0,
  seuilAlerte: 10,
  etat: "EPUISE" as const,
  proposition: {
    quantite,
    conditionnement:
      conditionnementId === null
        ? null
        : { id: conditionnementId, nom: "Carton", quantiteBase: 24 },
    quantiteBase: quantite,
  },
  cout: null,
});

const group = (
  fournisseurId: string | null,
  lignes: ReturnType<typeof line>[],
): Reorder["groupes"][number] => ({
  fournisseurId,
  fournisseur: fournisseurId === null ? null : "Diallo",
  produits: lignes.length,
  total: 0,
  lignes,
});

describe("purchaseHref", () => {
  it("fournisseur, puis chaque ligne : produit~conditionnement~quantité", () => {
    expect(purchaseHref(group("s1", [line("p1", "k1", 2), line("p2", null, 20)]))).toBe(
      "/achats/nouveau?fournisseur=s1&l=p1~k1~2,p2~~20",
    );
  });

  it("sans fournisseur : pas de paramètre fournisseur", () => {
    expect(purchaseHref(group(null, [line("p1", "k1", 1)]))).toBe(
      "/achats/nouveau?l=p1~k1~1",
    );
  });
});
