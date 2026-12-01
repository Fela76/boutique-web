import { describe, expect, it } from "vitest";
import { stockState } from "./stock-state";

// Mêmes cas que `stock-rules.spec.ts` de l'API : les deux copies doivent rester identiques.
describe("état du stock (STK-01)", () => {
  it.each([
    [-2, 10, "NEGATIF"],
    [0, 10, "EPUISE"],
    [10, 10, "FAIBLE"],
    [4.5, 10, "FAIBLE"],
    [11, 10, "NORMAL"],
  ] as const)("stock %p, seuil %p → %p", (quantite, seuil, attendu) => {
    expect(stockState(quantite, seuil)).toBe(attendu);
  });

  it("un seuil à 0 ne rend jamais « faible » un produit en stock", () => {
    expect(stockState(1, 0)).toBe("NORMAL");
  });
});
