import { describe, expect, it } from "vitest";
import type { CartLine } from "./cart";
import { viewCheckout, type CheckoutState } from "./checkout-model";

const savon = (quantiteSaisie: number): CartLine => ({
  key: "p1",
  productId: "p1",
  packagingId: null,
  nom: "Savon",
  libelle: "pièce",
  quantiteBase: 1,
  decimal: false,
  quantiteSaisie,
  prixUnitaire: 2_500,
  prixMin: null,
  tarif: "DETAIL",
  minimums: { DETAIL: null, GROS: null },
  tarifChoisi: false,
  cout: null,
});
const cash = (texte: string | null) => ({ moyen: "ESPECES" as const, texte });
const state = (over: Partial<CheckoutState> = {}): CheckoutState => ({
  remiseText: "",
  rows: [cash(null)],
  especesText: "",
  ...over,
});

describe("viewCheckout", () => {
  it("par défaut, tout est payé en espèces", () => {
    const view = viewCheckout([savon(3)], state(), false);

    expect(view.total).toBe(7_500);
    expect(view.montants).toEqual([7_500]);
    expect(view.totals).toMatchObject({ resteDu: 0, monnaieRendue: 0 });
  });

  it("espèces données : la monnaie à rendre", () => {
    const view = viewCheckout([savon(3)], state({ especesText: "10 000" }), false);

    expect(view.totals?.monnaieRendue).toBe(2_500);
    expect(view.especesDonnees).toBe(10_000);
  });

  it("paiement partagé : la 1re ligne prend le reste", () => {
    const view = viewCheckout(
      [savon(3)],
      state({
        rows: [cash(null), { moyen: "ORANGE_MONEY", texte: "2500" }],
      }),
      false,
    );

    expect(view.montants).toEqual([5_000, 2_500]);
    expect(view.totals?.resteDu).toBe(0);
  });

  it("un montant partiel laisse un reste dû (crédit)", () => {
    const view = viewCheckout([savon(3)], state({ rows: [cash("2500")] }), false);

    expect(view.totals).toMatchObject({ resteDu: 5_000, estACredit: true });
  });

  it("un paiement au-dessus du total est incohérent", () => {
    expect(
      viewCheckout([savon(3)], state({ rows: [cash("9000")] }), false).totals,
    ).toBeNull();
  });

  it("la remise ne compte que si elle est permise, et jamais au-dessus du sous-total", () => {
    expect(viewCheckout([savon(4)], state({ remiseText: "1000" }), false).total).toBe(
      10_000,
    );
    expect(viewCheckout([savon(4)], state({ remiseText: "1000" }), true).total).toBe(
      9_000,
    );
    expect(viewCheckout([savon(4)], state({ remiseText: "99999" }), true).total).toBe(0);
  });
});

describe("viewCheckout — plafond de remise du vendeur (RG-04)", () => {
  it("la remise est limitée à un pourcentage du sous-total", () => {
    // 10 000 GNF de sous-total, plafond 10 % : 1 000 au plus.
    expect(viewCheckout([savon(4)], state({ remiseText: "5000" }), true, 10).total).toBe(
      9_000,
    );
    expect(viewCheckout([savon(4)], state({ remiseText: "500" }), true, 10).total).toBe(
      9_500,
    );
  });

  it("plafond à 0 : aucune remise, même demandée", () => {
    expect(viewCheckout([savon(4)], state({ remiseText: "500" }), false, 0).total).toBe(
      10_000,
    );
  });
});
