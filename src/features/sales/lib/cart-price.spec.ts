import { describe, expect, it } from "vitest";
import type { LocalPackaging, LocalProduct } from "@/lib/offline/db";
import {
  cartBlock,
  maxDiscountAboveCost,
  maxDiscountAboveMinimums,
  newCartLine,
  setPrice,
} from "./cart";

const riz: LocalProduct = {
  id: "riz",
  nom: "Riz 50 kg",
  categoryId: null,
  unitId: "u",
  supplierId: null,
  prixVente: 350_000,
  prixMin: 320_000,
  coutRevient: 300_000,
  seuilAlerte: 0,
  codeBarres: null,
  actif: true,
};
const unit = { nom: "sac", decimale: false };
const line = newCartLine(riz, unit, null);
const at = (price: number) => setPrice([line], line.key, price);

describe("prix négocié dans le panier (RG-26)", () => {
  it("la ligne arrive sans prix, avec son minimum et son coût", () => {
    expect(line).toMatchObject({
      prixUnitaire: null,
      prixMin: 320_000,
      cout: 300_000,
    });
  });

  it("un ancien prix de vente resté dans le catalogue ne remplit plus la ligne", () => {
    expect(riz.prixVente).toBe(350_000);
    expect(line.prixUnitaire).toBeNull();
    expect(at(330_000)[0]).toMatchObject({ prixUnitaire: 330_000, prixMin: 320_000 });
  });

  it("le vendeur est bloqué sous le minimum, pas au minimum ; l'admin passe", () => {
    expect(cartBlock(at(310_000), false)?.reason).toBe("belowMin");
    expect(cartBlock(at(320_000), false)).toBeNull();
    expect(cartBlock(at(310_000), true)).toBeNull();
  });

  it("un article sans prix bloque tout le monde", () => {
    const libre = newCartLine({ ...riz, prixVente: null, prixMin: null }, unit, null);
    expect(libre.prixUnitaire).toBeNull();
    expect(cartBlock([libre], true)?.reason).toBe("noPrice");
  });

  it("un appareil avec d'anciennes données (sans minimum) vend comme avant", () => {
    const ancien = { ...riz };
    delete ancien.prixMin;
    delete ancien.coutRevient;
    expect(newCartLine(ancien, unit, null)).toMatchObject({ prixMin: null, cout: null });
  });

  it("un carton sans minimum propre reprend celui de la pièce × le contenu", () => {
    const carton: LocalPackaging = {
      id: "c",
      productId: "riz",
      nom: "Palette",
      quantiteBase: 10,
      prixVente: null,
      codeBarres: null,
      actif: true,
    };
    expect(newCartLine(riz, unit, carton)).toMatchObject({
      prixUnitaire: null,
      prixMin: 3_200_000,
      cout: 3_000_000,
    });
  });

  it("la remise s'arrête au minimum pour le vendeur, au coût pour l'alerte de l'admin", () => {
    expect(maxDiscountAboveMinimums(at(350_000))).toBe(30_000);
    expect(maxDiscountAboveMinimums(at(320_000))).toBe(0);
    expect(maxDiscountAboveCost(at(350_000))).toBe(50_000);
  });
});
