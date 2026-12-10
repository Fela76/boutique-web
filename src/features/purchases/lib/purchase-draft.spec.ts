import { describe, expect, it } from "vitest";
import type { PurchasableProduct } from "../api/schemas";
import {
  newLine,
  parseAmountInput,
  summarizeLine,
  suggestedCost,
  toPayload,
  totalOf,
  untrackableDebt,
  validateLine,
  withPackaging,
  type FormValues,
} from "./purchase-draft";

const savon: PurchasableProduct = {
  id: "p1",
  nom: "Savon Lux",
  unite: { id: "u", nom: "pièce", decimale: false },
  stock: 3,
  prixAchat: 1800,
  coutRevient: 2000,
};
const riz: PurchasableProduct = {
  id: "p2",
  nom: "Riz en vrac",
  unite: { id: "u2", nom: "kg", decimale: true },
  stock: 20,
};
const carton = { id: "k1", nom: "Carton", quantiteBase: 24 };

const cartons = (nb: string, cout: string) =>
  newLine(savon, [carton], { packagingId: "k1", nb, cout });

const values: FormValues = {
  date: "2026-12-02",
  supplierId: null,
  fournisseurLibre: "",
  notes: "",
  paiement: "RIEN",
  paye: "",
  moyen: "ESPECES",
  arrive: false,
  frais: "",
};

describe("summarizeLine", () => {
  it("10 cartons de 24 à 252 000 : 240 pièces à 10 500, 2 520 000 GNF", () => {
    expect(summarizeLine(cartons("10", "252000"))).toEqual({
      quantite: 240,
      coutTotal: 2_520_000,
      coutUnitaire: 10_500,
    });
  });

  it("un prix saisi avec des espaces est compris", () => {
    expect(summarizeLine(cartons("1", "252 000"))?.coutTotal).toBe(252_000);
  });

  it("à l'unité de base, une quantité décimale au poids", () => {
    const line = newLine(riz, [], { nb: "42,5", cout: "7600" });

    expect(summarizeLine(line)).toEqual({
      quantite: 42.5,
      coutTotal: 323_000,
      coutUnitaire: 7_600,
    });
  });

  it("tant que la saisie est incomplète : rien à résumer", () => {
    expect(summarizeLine(cartons("", "252000"))).toBeNull();
    expect(summarizeLine(cartons("10", ""))).toBeNull();
    expect(summarizeLine(cartons("0", "100"))).toBeNull();
  });
});

describe("totalOf", () => {
  it("additionne les lignes complètes, ignore celles qui ne le sont pas", () => {
    expect(
      totalOf([cartons("10", "252000"), cartons("1", "100000"), cartons("", "")]),
    ).toBe(2_620_000);
    expect(totalOf([])).toBe(0);
  });
});

describe("validateLine", () => {
  it("une ligne complète est valide", () => {
    expect(validateLine(cartons("10", "252000"))).toBeNull();
  });

  it("quantité absente ou nulle, prix absent", () => {
    expect(validateLine(cartons("", "100"))).toBe("quantite");
    expect(validateLine(cartons("0", "100"))).toBe("quantite");
    expect(validateLine(cartons("2", ""))).toBe("cout");
  });

  it("un conditionnement se compte en entiers ; l'unité de base, selon l'unité", () => {
    expect(validateLine(cartons("2,5", "100"))).toBe("entier");
    expect(validateLine(newLine(savon, [], { nb: "1,5", cout: "100" }))).toBe("entier");
    expect(validateLine(newLine(riz, [], { nb: "1,5", cout: "100" }))).toBeNull();
  });
});

describe("suggestedCost", () => {
  it("coût de revient × contenu du conditionnement, à défaut le prix d'achat", () => {
    expect(suggestedCost(savon, 24)).toBe(48_000);
    expect(suggestedCost({ ...savon, coutRevient: 0 }, 24)).toBe(43_200);
    expect(suggestedCost({ ...savon, coutRevient: undefined }, 1)).toBe(1_800);
  });

  it("coût inconnu (vendeur) : pas de suggestion", () => {
    expect(suggestedCost(riz, 1)).toBeNull();
  });
});

describe("parseAmountInput", () => {
  it("des chiffres, avec ou sans espaces", () => {
    expect(parseAmountInput("252 000")).toBe(252_000);
    expect(parseAmountInput("0")).toBe(0);
    expect(parseAmountInput("")).toBeNull();
    expect(parseAmountInput("12,5")).toBeNull();
  });
});

describe("toPayload", () => {
  it("lignes, date, et rien d'autre quand tout est vide", () => {
    expect(toPayload(values, [cartons("10", "252000")])).toEqual({
      date: "2026-12-02",
      lignes: [
        {
          productId: "p1",
          packagingId: "k1",
          nbConditionnements: 10,
          coutConditionnement: 252_000,
        },
      ],
    });
  });

  it("la fiche fournisseur prime sur le nom libre", () => {
    expect(
      toPayload({ ...values, supplierId: "s1", fournisseurLibre: "Autre" }, [
        cartons("1", "10"),
      ]),
    ).toMatchObject({ supplierId: "s1" });
    expect(
      toPayload({ ...values, fournisseurLibre: " Marché " }, [cartons("1", "10")]),
    ).toMatchObject({ fournisseurLibre: "Marché" });
  });

  it("le paiement part s'il y a un montant, avec son moyen", () => {
    expect(
      toPayload(
        { ...values, paiement: "PARTIE", paye: "500 000", moyen: "ORANGE_MONEY" },
        [cartons("1", "10")],
      ),
    ).toMatchObject({ paiement: { montant: 500_000, moyen: "ORANGE_MONEY" } });
    expect(toPayload({ ...values, paye: "0" }, [cartons("1", "10")])).not.toHaveProperty(
      "paiement",
    );
  });

  it("tout payé et déjà arrivé : le total part avec la réception et la péremption", () => {
    const line = { ...cartons("2", "10"), datePeremption: "2027-03-31" };

    expect(
      toPayload({ ...values, paiement: "TOUT", arrive: true, frais: "5" }, [line]),
    ).toMatchObject({
      lignes: [{ datePeremption: "2027-03-31" }],
      paiement: { montant: 20 },
      reception: { frais: 5 },
    });
    expect(toPayload(values, [line]).lignes[0]).not.toHaveProperty("datePeremption");
  });

  it("garde les notes nettoyées et l'unité de base sans conditionnement", () => {
    const line = newLine(riz, [], { nb: "42,5", cout: "7600" });

    const payload = toPayload({ ...values, notes: "  urgent " }, [line]);

    expect(payload.notes).toBe("urgent");
    expect(payload.lignes[0]).toEqual({
      productId: "p2",
      packagingId: null,
      nbConditionnements: 42.5,
      coutConditionnement: 7_600,
    });
  });
});

describe("untrackableDebt (RG-23)", () => {
  it("sans fiche fournisseur et pas tout payé : avertir", () => {
    expect(untrackableDebt(null, 100_000, 30_000)).toBe(true);
    expect(untrackableDebt(null, 100_000, 0)).toBe(true);
  });

  it("avec une fiche, ou entièrement payé, ou rien à payer : pas d'avertissement", () => {
    expect(untrackableDebt("s1", 100_000, 0)).toBe(false);
    expect(untrackableDebt(null, 100_000, 100_000)).toBe(false);
    expect(untrackableDebt(null, 0, 0)).toBe(false);
  });
});

describe("withPackaging", () => {
  const ligne = (cout: string) =>
    newLine({ ...savon, coutRevient: 2000 }, [carton], { cout });

  it("le prix proposé suit le nouveau contenu, dans les deux sens", () => {
    const enCarton = withPackaging(ligne("2000"), "k1");
    expect(enCarton.cout).toBe("48000");
    expect(withPackaging(enCarton, null).cout).toBe("2000");
  });

  it("un prix tapé par le commerçant reste tel quel", () => {
    expect(withPackaging(ligne("45000"), "k1")).toMatchObject({
      packagingId: "k1",
      cout: "45000",
    });
  });
});
