import { describe, expect, it } from "vitest";
import {
  completeDraft,
  EMPTY_DRAFT,
  remainingOf,
  toReceptionPayload,
  validateReceptionLine,
} from "./reception-draft";

const line = { quantite: 240, quantiteRecue: 144, nbConditionnements: 10 };

describe("remainingOf", () => {
  it("commandé − reçu, jamais négatif", () => {
    expect(remainingOf(line)).toBe(96);
    expect(remainingOf({ quantite: 10, quantiteRecue: 10 })).toBe(0);
    expect(remainingOf({ quantite: 10, quantiteRecue: 12 })).toBe(0);
  });

  it("sans erreur d'arrondi sur les décimales", () => {
    expect(remainingOf({ quantite: 42.5, quantiteRecue: 0.1 })).toBe(42.4);
  });
});

describe("completeDraft — « Ligne complète »", () => {
  it("met tout ce qui reste, avec la virgule française, sans toucher à la péremption", () => {
    expect(completeDraft(line, { quantite: "", datePeremption: "2027-03-31" })).toEqual({
      quantite: "96",
      datePeremption: "2027-03-31",
    });
    expect(
      completeDraft({ quantite: 42.5, quantiteRecue: 0 }, EMPTY_DRAFT).quantite,
    ).toBe("42,5");
  });
});

describe("validateReceptionLine", () => {
  it("une ligne laissée vide n'est pas reçue cette fois : pas d'erreur", () => {
    expect(validateReceptionLine(line, EMPTY_DRAFT, false)).toBeNull();
  });

  it("une quantité dans ce qui reste est valide, y compris tout le reste", () => {
    expect(
      validateReceptionLine(line, { ...EMPTY_DRAFT, quantite: "50" }, false),
    ).toBeNull();
    expect(
      validateReceptionLine(line, { ...EMPTY_DRAFT, quantite: "96" }, false),
    ).toBeNull();
  });

  it("plus que ce qui reste : refusée", () => {
    expect(validateReceptionLine(line, { ...EMPTY_DRAFT, quantite: "97" }, false)).toBe(
      "depasse",
    );
  });

  it("nulle, illisible, ou décimale sur une unité entière : quantité invalide", () => {
    expect(validateReceptionLine(line, { ...EMPTY_DRAFT, quantite: "0" }, false)).toBe(
      "quantite",
    );
    expect(validateReceptionLine(line, { ...EMPTY_DRAFT, quantite: "abc" }, false)).toBe(
      "quantite",
    );
    expect(validateReceptionLine(line, { ...EMPTY_DRAFT, quantite: "1,5" }, false)).toBe(
      "quantite",
    );
    expect(
      validateReceptionLine(line, { ...EMPTY_DRAFT, quantite: "1,5" }, true),
    ).toBeNull();
  });
});

describe("toReceptionPayload", () => {
  const lines = ["i1", "i2", "i3"].map((id) => ({
    id,
    quantite: 200,
    quantiteRecue: 0,
  }));

  it("ne garde que les lignes remplies, avec leur péremption", () => {
    expect(
      toReceptionPayload({ date: "", frais: "" }, lines, {
        i1: { quantite: "96", datePeremption: "2027-03-31" },
        i2: { quantite: "", datePeremption: "2027-01-01" },
      }),
    ).toEqual({
      lignes: [{ purchaseItemId: "i1", quantite: 96, datePeremption: "2027-03-31" }],
    });
  });

  it("les frais et la date partent quand ils sont saisis, avec ou sans espaces", () => {
    expect(
      toReceptionPayload({ date: "2026-12-02", frais: "14 400" }, lines, {
        i3: { quantite: "1,5", datePeremption: "" },
      }),
    ).toEqual({
      date: "2026-12-02",
      frais: 14_400,
      lignes: [{ purchaseItemId: "i3", quantite: 1.5 }],
    });
  });

  it("des frais illisibles ne partent pas", () => {
    expect(
      toReceptionPayload({ date: "", frais: "12,5" }, lines, {
        i1: { quantite: "1", datePeremption: "" },
      }),
    ).not.toHaveProperty("frais");
  });
});

describe("compter en cartons", () => {
  const cartons = {
    id: "i1",
    quantite: 240,
    quantiteRecue: 144,
    conditionnement: "Carton",
    quantiteBaseParCond: 24,
  };

  it("4 cartons restants : « tout » écrit 4, et 96 pièces partent", () => {
    const draft = completeDraft(cartons, EMPTY_DRAFT);
    expect(draft.quantite).toBe("4");
    expect(
      toReceptionPayload({ date: "", frais: "" }, [cartons], { i1: draft }).lignes,
    ).toEqual([{ purchaseItemId: "i1", quantite: 96 }]);
  });

  it("5 cartons dépassent, un demi-carton se compte à l'unité", () => {
    expect(validateReceptionLine(cartons, { ...EMPTY_DRAFT, quantite: "5" }, false)).toBe(
      "depasse",
    );
    expect(
      validateReceptionLine(cartons, { ...EMPTY_DRAFT, quantite: "1,5" }, false),
    ).toBe("quantite");
    expect(
      validateReceptionLine(
        cartons,
        { ...EMPTY_DRAFT, quantite: "12", enUnite: true },
        false,
      ),
    ).toBeNull();
  });
});
