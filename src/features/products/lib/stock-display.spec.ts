import { describe, expect, it } from "vitest";
import type { Packaging } from "../api/schemas";
import { describeStockInPackagings, pluralize } from "./stock-display";

const packaging = (nom: string, quantiteBase: number): Packaging => ({
  id: nom,
  nom,
  quantiteBase,
  prixVente: null,
  prixMin: null,
  prixGros: null,
  prixMinGros: null,
  prixParUnite: null,
  codeBarres: null,
});

describe("pluralize", () => {
  it("met au pluriel à partir de 2, en minuscules", () => {
    expect(pluralize("Carton", 1)).toBe("carton");
    expect(pluralize("Carton", 2)).toBe("cartons");
    expect(pluralize("pièce", 10)).toBe("pièces");
    expect(pluralize("pièce", 0)).toBe("pièce");
  });

  it("n'ajoute jamais de s à une abréviation d'unité", () => {
    expect(pluralize("kg", 5)).toBe("kg");
    expect(pluralize("ml", 250)).toBe("ml");
  });

  it("ne change pas un mot qui finit déjà par s, x ou z", () => {
    expect(pluralize("Pots", 3)).toBe("pots");
    expect(pluralize("Prix", 3)).toBe("prix");
  });
});

describe("describeStockInPackagings", () => {
  const carton = packaging("Carton", 24);

  it("34 pièces avec un carton de 24 → « 1 carton + 10 pièces »", () => {
    expect(describeStockInPackagings(34, "pièce", [carton])).toBe("1 carton + 10 pièces");
  });

  it("48 pièces font 2 cartons pile, sans reste", () => {
    expect(describeStockInPackagings(48, "pièce", [carton])).toBe("2 cartons");
  });

  it("prend le plus grand conditionnement qui tient dans le stock", () => {
    const pack = packaging("Pack", 6);
    expect(describeStockInPackagings(30, "pièce", [pack, carton])).toBe(
      "1 carton + 6 pièces",
    );
    expect(describeStockInPackagings(20, "pièce", [pack, carton])).toBe(
      "3 packs + 2 pièces",
    );
  });

  it("garde les décimales d'une unité au poids", () => {
    const sac = packaging("Sac", 25);
    expect(describeStockInPackagings(52.5, "kg", [sac])).toBe("2 sacs + 2,5 kg");
  });

  it("rien à dire sans conditionnement, ou quand le stock est trop petit ou négatif", () => {
    expect(describeStockInPackagings(34, "pièce", [])).toBeNull();
    expect(describeStockInPackagings(10, "pièce", [carton])).toBeNull();
    expect(describeStockInPackagings(-5, "pièce", [carton])).toBeNull();
  });
});
