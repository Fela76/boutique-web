import { describe, expect, it } from "vitest";
import type { LocalPackaging, LocalProduct } from "@/lib/offline/db";
import {
  addToCart,
  type CartLine,
  baseQuantityOf,
  cartSubtotal,
  newCartLine,
  removeLine,
  setPrice,
  setQuantity,
} from "./cart";

const savon: LocalProduct = {
  id: "p1",
  nom: "Savon Lux",
  categoryId: null,
  unitId: "u1",
  supplierId: null,
  prixVente: 2_500,
  seuilAlerte: 5,
  codeBarres: null,
  actif: true,
};
const carton: LocalPackaging = {
  id: "c1",
  productId: "p1",
  nom: "Carton",
  quantiteBase: 24,
  prixVente: 58_000,
  codeBarres: null,
  actif: true,
};
const piece = { nom: "pièce", decimale: false };
const kg = { nom: "kg", decimale: true };

describe("newCartLine", () => {
  it("l'unité de base : prix de vente proposé, quantité 1", () => {
    expect(newCartLine(savon, piece, null)).toMatchObject({
      key: "p1",
      libelle: "pièce",
      quantiteBase: 1,
      quantiteSaisie: 1,
      prixUnitaire: 2_500,
      decimal: false,
    });
  });

  it("un kg se vend en décimales", () => {
    expect(newCartLine(savon, kg, null).decimal).toBe(true);
  });

  it("un carton : son prix proposé, jamais de décimales", () => {
    expect(newCartLine(savon, kg, carton)).toMatchObject({
      key: "p1|c1",
      libelle: "Carton de 24",
      quantiteBase: 24,
      prixUnitaire: 58_000,
      decimal: false,
    });
  });

  it("un produit sans prix de vente arrive sans prix : à saisir", () => {
    expect(
      newCartLine({ ...savon, prixVente: null }, piece, null).prixUnitaire,
    ).toBeNull();
  });

  it("un carton sans prix propre : prix de l'unité × contenu", () => {
    expect(newCartLine(savon, piece, { ...carton, prixVente: null }).prixUnitaire).toBe(
      60_000,
    );
  });

  it("un carton sans minimum propre : contenu × minimum de l'unité", () => {
    expect(newCartLine({ ...savon, prixMin: 2_000 }, piece, carton).prixMin).toBe(48_000);
  });
});

describe("panier", () => {
  it("le même article ajouté deux fois se cumule, pas deux lignes", () => {
    const line = newCartLine(savon, piece, null);
    const cart = addToCart(addToCart([], line), line);

    expect(cart).toHaveLength(1);
    expect(cart[0]?.quantiteSaisie).toBe(2);
  });

  it("le dernier article ajouté est en haut, même s'il était déjà au panier", () => {
    const unite = newCartLine(savon, piece, null);
    const gros = newCartLine(savon, piece, carton);

    const both = addToCart(addToCart([], unite), gros);
    expect(both.map((l) => l.key)).toEqual(["p1|c1", "p1"]);

    const again = addToCart(both, unite);
    expect(again.map((l) => l.key)).toEqual(["p1", "p1|c1"]);
    expect(again[0]?.quantiteSaisie).toBe(2);
  });

  it("l'unité et le carton d'un même produit sont deux lignes", () => {
    const cart = addToCart(
      addToCart([], newCartLine(savon, piece, null)),
      newCartLine(savon, piece, carton),
    );

    expect(cart).toHaveLength(2);
  });

  it("une quantité nulle ou vide retire la ligne", () => {
    const cart = addToCart([], newCartLine(savon, piece, null));

    expect(setQuantity(cart, "p1", 0)).toEqual([]);
    expect(setQuantity(cart, "p1", null)).toEqual([]);
    expect(setQuantity(cart, "p1", 3)[0]?.quantiteSaisie).toBe(3);
  });

  it("retirer une ligne", () => {
    const cart = addToCart([], newCartLine(savon, piece, null));

    expect(removeLine(cart, "p1")).toEqual([]);
  });

  it("2 cartons de 24 sortent 48 pièces et coûtent 116 000", () => {
    const cart = setQuantity(
      setPrice(addToCart([], newCartLine(savon, piece, carton)), "p1|c1", 58_000),
      "p1|c1",
      2,
    );

    expect(baseQuantityOf(cart[0] as CartLine)).toBe(48);
    expect(cartSubtotal(cart)).toBe(116_000);
  });

  it("1,5 kg à 12 000 : 18 000", () => {
    const riz = { ...savon, id: "p2", prixVente: 12_000 };
    const cart = setQuantity(
      setPrice(addToCart([], newCartLine(riz, kg, null)), "p2", 12_000),
      "p2",
      1.5,
    );

    expect(cartSubtotal(cart)).toBe(18_000);
  });
});
