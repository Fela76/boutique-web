import { describe, expect, it } from "vitest";
import {
  formatSignedQuantity,
  knownRef,
  linkedHref,
  pluralizeUnit,
  quantityTone,
} from "./movement-display";

const plain = (text: string): string => text.replace(/\s/g, " ");

describe("formatSignedQuantity", () => {
  it("met un plus, un vrai moins, et la virgule française", () => {
    expect(formatSignedQuantity(24)).toBe("+24");
    expect(formatSignedQuantity(-3)).toBe("−3");
    expect(formatSignedQuantity(-1.5)).toBe("−1,5");
    expect(plain(formatSignedQuantity(1200))).toBe("+1 200");
    expect(formatSignedQuantity(0)).toBe("0");
  });
});

describe("pluralizeUnit", () => {
  it("accorde, sauf les abréviations et les mots en s, x, z", () => {
    expect(pluralizeUnit("pièce", 3)).toBe("pièces");
    expect(pluralizeUnit("pièce", -3)).toBe("pièces");
    expect(pluralizeUnit("pièce", 1)).toBe("pièce");
    expect(pluralizeUnit("kg", 5)).toBe("kg");
    expect(pluralizeUnit("sachets", 5)).toBe("sachets");
  });
});

describe("quantityTone", () => {
  it("vert pour une entrée, rouge pour une perte, neutre pour une vente", () => {
    expect(quantityTone("RECEPTION", 24)).toBe("success");
    expect(quantityTone("ANNULATION_MOUVEMENT", 3)).toBe("success");
    expect(quantityTone("SORTIE", -3)).toBe("danger");
    expect(quantityTone("CORRECTION", -1)).toBe("danger");
    expect(quantityTone("VENTE", -2)).toBe("neutral");
  });
});

describe("opération liée", () => {
  it("seul le mouvement d'origine a un écran pour l'instant", () => {
    expect(linkedHref("stock_movement", "m1")).toBe("/stock/mouvements/fiche?id=m1");
    expect(linkedHref("sale", "v1")).toBeNull();
    expect(linkedHref(null, null)).toBeNull();
  });

  it("reconnaît les types d'opération connus", () => {
    expect(knownRef("sale")).toBe("sale");
    expect(knownRef("autre chose")).toBeNull();
    expect(knownRef(null)).toBeNull();
  });
});
