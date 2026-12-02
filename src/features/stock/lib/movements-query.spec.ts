import { describe, expect, it } from "vitest";
import { periodStart, toApiQuery, type MovementsListState } from "./movements-query";

const NOW = new Date("2026-12-01T14:30:00Z");
const base: MovementsListState = {
  q: "",
  type: null,
  utilisateur: null,
  periode: null,
  produit: null,
  tri: "recents",
};

describe("toApiQuery", () => {
  it("sans filtre : du plus récent au plus ancien", () => {
    expect(toApiQuery(base, "", NOW)).toEqual({ sortOrder: "desc" });
  });

  it("la recherche ne part qu'à 2 caractères", () => {
    expect(toApiQuery(base, "s", NOW)).toEqual({ sortOrder: "desc" });
    expect(toApiQuery(base, " sa ", NOW)).toEqual({ search: "sa", sortOrder: "desc" });
  });

  it("transmet type, utilisateur et produit", () => {
    expect(
      toApiQuery({ ...base, type: "SORTIE", utilisateur: "u1", produit: "p1" }, "", NOW),
    ).toEqual({ type: "SORTIE", userId: "u1", productId: "p1", sortOrder: "desc" });
  });

  it("ignore un type inconnu écrit à la main dans l'adresse", () => {
    expect(toApiQuery({ ...base, type: "BIZARRE" }, "", NOW)).toEqual({
      sortOrder: "desc",
    });
  });

  it("trie dans l'autre sens, et retombe sur le défaut si le tri est inconnu", () => {
    expect(toApiQuery({ ...base, tri: "anciens" }, "", NOW).sortOrder).toBe("asc");
    expect(toApiQuery({ ...base, tri: "n'importe quoi" }, "", NOW).sortOrder).toBe(
      "desc",
    );
  });

  it("période : début de journée, stable pendant toute la journée", () => {
    const morning = toApiQuery(
      { ...base, periode: "aujourdhui" },
      "",
      new Date("2026-12-01T00:01:00Z"),
    );
    const evening = toApiQuery(
      { ...base, periode: "aujourdhui" },
      "",
      new Date("2026-12-01T23:59:00Z"),
    );

    expect(morning.from).toBe("2026-12-01T00:00:00.000Z");
    expect(evening.from).toBe(morning.from);
  });
});

describe("periodStart", () => {
  it("7 jours : aujourd'hui et les 6 jours d'avant", () => {
    expect(periodStart("7j", NOW)).toBe("2026-11-25T00:00:00.000Z");
  });

  it("30 jours : traverse le changement de mois et d'année", () => {
    expect(periodStart("30j", NOW)).toBe("2026-11-02T00:00:00.000Z");
    expect(periodStart("30j", new Date("2027-01-10T08:00:00Z"))).toBe(
      "2026-12-12T00:00:00.000Z",
    );
  });
});
