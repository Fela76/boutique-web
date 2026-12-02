import { describe, expect, it } from "vitest";
import { periodStart, toApiQuery, type PurchasesListState } from "./purchases-query";

const NOW = new Date("2026-12-02T14:30:00Z");
const base: PurchasesListState = {
  q: "",
  paiement: null,
  reception: null,
  periode: null,
  fournisseur: null,
};

describe("toApiQuery (écran Achats)", () => {
  it("sans filtre : rien", () => {
    expect(toApiQuery(base, "", NOW)).toEqual({});
  });

  it("la recherche ne part qu'à 2 caractères", () => {
    expect(toApiQuery(base, "s", NOW)).toEqual({});
    expect(toApiQuery(base, " sa ", NOW)).toEqual({ search: "sa" });
  });

  it("transmet paiement, réception et fournisseur", () => {
    expect(
      toApiQuery(
        { ...base, paiement: "PARTIEL", reception: "RECU", fournisseur: "s1" },
        "",
        NOW,
      ),
    ).toEqual({ statutPaiement: "PARTIEL", statutReception: "RECU", supplierId: "s1" });
  });

  it("ignore un état inconnu écrit à la main dans l'adresse", () => {
    expect(toApiQuery({ ...base, paiement: "BIZARRE", reception: "?" }, "", NOW)).toEqual(
      {},
    );
  });

  it("période : début de journée, stable pendant toute la journée", () => {
    expect(
      toApiQuery({ ...base, periode: "7j" }, "", new Date("2026-12-02T00:01:00Z")).from,
    ).toBe("2026-11-26");
    expect(
      toApiQuery({ ...base, periode: "7j" }, "", new Date("2026-12-02T23:59:00Z")).from,
    ).toBe("2026-11-26");
  });
});

describe("periodStart", () => {
  it("traverse le changement de mois et d'année", () => {
    expect(periodStart("30j", NOW)).toBe("2026-11-03");
    expect(periodStart("30j", new Date("2027-01-10T08:00:00Z"))).toBe("2026-12-12");
  });
});
