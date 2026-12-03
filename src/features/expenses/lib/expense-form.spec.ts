import { describe, expect, it } from "vitest";
import {
  emptyValues,
  toPayload,
  validateExpense,
  valuesFromExpense,
} from "./expense-form";

const now = new Date("2026-12-15T14:30:00.000Z");

describe("expense-form", () => {
  it("le formulaire vide propose espèces et la date du jour", () => {
    expect(emptyValues(now)).toEqual({
      categoryId: null,
      montant: "",
      moyen: "ESPECES",
      date: "2026-12-15",
      description: "",
    });
  });

  it("catégorie, montant et date sont obligatoires", () => {
    expect(validateExpense(emptyValues(now))).toEqual({
      categoryId: "categorie",
      montant: "montant",
    });
    expect(
      validateExpense({ ...emptyValues(now), categoryId: "k1", montant: "150 000" }),
    ).toEqual({});
    expect(
      validateExpense({ ...emptyValues(now), categoryId: "k1", montant: "0" }),
    ).toEqual({ montant: "montant" });
    expect(
      validateExpense({
        ...emptyValues(now),
        categoryId: "k1",
        montant: "5000",
        date: "02/12/2026",
      }),
    ).toEqual({ date: "date" });
  });

  it("le corps envoyé : montant en nombre, description vide = null", () => {
    expect(
      toPayload({
        categoryId: "k1",
        montant: "150 000",
        moyen: "ORANGE_MONEY",
        date: "2026-12-02",
        description: "  ",
      }),
    ).toEqual({
      categoryId: "k1",
      montant: 150_000,
      moyen: "ORANGE_MONEY",
      date: "2026-12-02",
      description: null,
    });
  });

  it("une dépense existante remplit le formulaire", () => {
    expect(
      valuesFromExpense({
        id: "e1",
        categoryId: "k1",
        categorie: "Loyer",
        montant: 150_000,
        moyen: "ESPECES",
        date: "2026-12-02",
        description: null,
        creePar: "Admin",
        annulation: null,
        createdAt: "",
      }),
    ).toEqual({
      categoryId: "k1",
      montant: "150000",
      moyen: "ESPECES",
      date: "2026-12-02",
      description: "",
    });
  });
});
