import { describe, expect, it } from "vitest";
import { toApiQuery, periodRange, type HistoryState } from "./history-query";

const now = new Date("2026-12-15T14:30:00.000Z");
const none = { du: null, au: null };

describe("periodRange", () => {
  it("aujourd'hui : de minuit à 23 h 59", () => {
    expect(periodRange("jour", now, none)).toEqual({
      from: "2026-12-15T00:00:00.000Z",
      to: "2026-12-15T23:59:59.999Z",
    });
  });

  it("7 jours : aujourd'hui et les 6 jours d'avant", () => {
    expect(periodRange("7j", now, none).from).toBe("2026-12-09T00:00:00.000Z");
  });

  it("ce mois : du 1er au dernier jour", () => {
    expect(periodRange("mois", now, none)).toEqual({
      from: "2026-12-01T00:00:00.000Z",
      to: "2026-12-31T23:59:59.999Z",
    });
    expect(periodRange("mois", new Date("2026-02-10T00:00:00.000Z"), none).to).toBe(
      "2026-02-28T23:59:59.999Z",
    );
  });

  it("cette année", () => {
    expect(periodRange("annee", now, none)).toEqual({
      from: "2026-01-01T00:00:00.000Z",
      to: "2026-12-31T23:59:59.999Z",
    });
  });

  it("personnalisée : de la date de début à celle de fin, incluses", () => {
    expect(periodRange("perso", now, { du: "2026-11-01", au: "2026-11-30" })).toEqual({
      from: "2026-11-01T00:00:00.000Z",
      to: "2026-11-30T23:59:59.999Z",
    });
    expect(periodRange("perso", now, { du: "2026-11-05", au: null }).to).toBe(
      "2026-11-05T23:59:59.999Z",
    );
  });
});

describe("toApiQuery", () => {
  const state: HistoryState = {
    q: "",
    periode: "jour",
    du: null,
    au: null,
    statut: null,
    moyen: null,
    type: null,
    vendeur: null,
    montant: null,
    tri: "date-desc",
  };

  it("par défaut : aujourd'hui, du plus récent au plus ancien", () => {
    expect(toApiQuery(state, "", now)).toEqual({
      from: "2026-12-15T00:00:00.000Z",
      to: "2026-12-15T23:59:59.999Z",
      sortBy: "date",
      sortOrder: "desc",
    });
  });

  it("transmet les filtres, la recherche (2 caractères au moins), la tranche de montant et le tri", () => {
    expect(
      toApiQuery(
        {
          ...state,
          statut: "VALIDEE",
          moyen: "ORANGE_MONEY",
          type: "CREDIT",
          vendeur: "u1",
          montant: "moyen",
          tri: "total-asc",
        },
        " mariam ",
        now,
      ),
    ).toMatchObject({
      search: "mariam",
      statut: "VALIDEE",
      moyen: "ORANGE_MONEY",
      type: "CREDIT",
      vendeurId: "u1",
      minTotal: 10_000,
      maxTotal: 50_000,
      sortBy: "total",
      sortOrder: "asc",
    });
    expect(toApiQuery(state, "m", now).search).toBeUndefined();
  });

  it("une période ou un tri inconnus retombent sur les valeurs par défaut", () => {
    expect(toApiQuery({ ...state, periode: "x", tri: "y" }, "", now)).toMatchObject({
      from: "2026-12-15T00:00:00.000Z",
      sortBy: "date",
    });
  });
});
