import { describe, expect, it } from "vitest";
import type { LocalPackaging, LocalProduct } from "@/lib/offline/db";
import { cartBlock, newCartLine, setCartTarif, setLineTarif, setPrice } from "./cart";

/** Le casque de « Nouveau produit » : aucun prix de vente, seulement des minimums. */
const casque: LocalProduct = {
  id: "casque",
  nom: "Casque Bluetooth",
  categoryId: null,
  unitId: "u",
  supplierId: null,
  prixVente: null,
  prixMin: 80_000,
  prixMinGros: 75_000,
  seuilAlerte: 0,
  codeBarres: null,
  actif: true,
};
const carton: LocalPackaging = {
  id: "c12",
  productId: "casque",
  nom: "carton",
  quantiteBase: 12,
  prixVente: null,
  prixMin: 1_000_000,
  prixMinGros: 900_000,
  codeBarres: null,
  actif: true,
};
const piece = { nom: "pièce", decimale: false };

describe("le minimum est proposé au panier quand il n'y a pas de prix de vente", () => {
  it("la pièce : minimum détail au détail, minimum gros au gros", () => {
    expect(newCartLine(casque, piece, null, "DETAIL")).toMatchObject({
      prixUnitaire: 80_000,
      prixPropose: true,
    });
    expect(newCartLine(casque, piece, null, "GROS").prixUnitaire).toBe(75_000);
  });

  it("le carton : son propre minimum, par tarif", () => {
    expect(newCartLine(casque, piece, carton, "DETAIL").prixUnitaire).toBe(1_000_000);
    expect(newCartLine(casque, piece, carton, "GROS").prixUnitaire).toBe(900_000);
  });

  it("un carton sans minimum propre : minimum de la pièce × le contenu", () => {
    const nu = { ...carton, prixMin: null, prixMinGros: null };
    expect(newCartLine(casque, piece, nu, "DETAIL").prixUnitaire).toBe(960_000);
    expect(newCartLine(casque, piece, nu, "GROS").prixUnitaire).toBe(900_000);
  });

  it("sans minimum gros, le gros prend le minimum détail", () => {
    const sansGros = { ...casque, prixMinGros: null };
    expect(newCartLine(sansGros, piece, null, "GROS").prixUnitaire).toBe(80_000);
  });

  it("un prix de vente enregistré passe avant le minimum (au détail)", () => {
    const vendu = { ...casque, prixVente: 95_000 };
    expect(newCartLine(vendu, piece, null, "DETAIL").prixUnitaire).toBe(95_000);
  });

  it("ni prix ni minimum : rien n'est proposé, le prix est à saisir", () => {
    const libre = { ...casque, prixMin: null, prixMinGros: null };
    const line = newCartLine(libre, piece, null);
    expect(line).toMatchObject({ prixUnitaire: null, prixPropose: false });
    expect(cartBlock([line], true)?.reason).toBe("noPrice");
  });

  it("changer de tarif change le prix proposé, pas un prix tapé", () => {
    const line = newCartLine(casque, piece, null, "DETAIL");
    expect(setLineTarif([line], line.key, "GROS")[0]?.prixUnitaire).toBe(75_000);
    expect(setCartTarif([line], "GROS")[0]?.prixUnitaire).toBe(75_000);

    const tape = setPrice([line], line.key, 90_000);
    expect(tape[0]?.prixPropose).toBe(false);
    expect(setCartTarif(tape, "GROS")[0]?.prixUnitaire).toBe(90_000);
  });

  it("le vendeur peut vendre au minimum proposé : la ligne n'est pas bloquée", () => {
    const line = newCartLine(casque, piece, null, "DETAIL");
    expect(cartBlock([line], false)).toBeNull();
  });
});
