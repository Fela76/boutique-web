import { describe, expect, it } from "vitest";
import { toApiQuery, type SuppliersListState } from "./suppliers-query";

const base: SuppliersListState = { q: "", dette: null, statut: null, tri: "nom-asc" };

describe("toApiQuery (écran Fournisseurs)", () => {
  it("par défaut : les actifs, la plus grosse dette d'abord", () => {
    expect(toApiQuery({ ...base, tri: "" }, "")).toEqual({
      actif: true,
      sortBy: "dette",
      sortOrder: "desc",
    });
  });

  it("la recherche ne part qu'à 2 caractères", () => {
    expect(toApiQuery(base, "d")).not.toHaveProperty("search");
    expect(toApiQuery(base, " di ")).toMatchObject({ search: "di" });
  });

  it("« Avec dette » et « Désactivés »", () => {
    expect(toApiQuery({ ...base, dette: "avec" }, "")).toMatchObject({ avecDette: true });
    expect(toApiQuery({ ...base, statut: "desactives" }, "")).toMatchObject({
      actif: false,
    });
    expect(toApiQuery({ ...base, statut: "actifs" }, "")).toMatchObject({ actif: true });
  });

  it("trie par dette décroissante, ou retombe sur le défaut", () => {
    expect(toApiQuery({ ...base, tri: "dette-desc" }, "")).toMatchObject({
      sortBy: "dette",
      sortOrder: "desc",
    });
    expect(toApiQuery({ ...base, tri: "nom-asc" }, "")).toMatchObject({
      sortBy: "nom",
      sortOrder: "asc",
    });
    expect(toApiQuery({ ...base, tri: "n'importe quoi" }, "")).toMatchObject({
      sortBy: "dette",
      sortOrder: "desc",
    });
  });
});
