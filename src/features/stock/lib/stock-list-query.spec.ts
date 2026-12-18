import { describe, expect, it } from "vitest";
import { toApiQuery, type StockListState } from "./stock-list-query";

const base: StockListState = {
  q: "",
  categorie: null,
  etat: null,
  peremption: null,
  tri: "recent",
};

describe("toApiQuery (écran Stock)", () => {
  it("par défaut : le dernier produit ajouté d'abord", () => {
    expect(toApiQuery(base, "")).toEqual({ sortBy: "createdAt", sortOrder: "desc" });
  });

  it("la recherche ne part qu'à 2 caractères", () => {
    expect(toApiQuery(base, "s")).toEqual({ sortBy: "createdAt", sortOrder: "desc" });
    expect(toApiQuery(base, " sa ")).toMatchObject({ search: "sa" });
  });

  it("transmet catégorie, état et péremption", () => {
    expect(
      toApiQuery({ ...base, categorie: "c1", etat: "FAIBLE", peremption: "bientot" }, ""),
    ).toEqual({
      categoryId: "c1",
      etatStock: "FAIBLE",
      bientotPerime: true,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });

  it("trie par nom, ou du plus haut au plus bas ; un tri inconnu retombe sur le défaut", () => {
    expect(toApiQuery({ ...base, tri: "nom-asc" }, "")).toMatchObject({
      sortBy: "nom",
      sortOrder: "asc",
    });
    expect(toApiQuery({ ...base, tri: "stock-desc" }, "")).toMatchObject({
      sortBy: "stock",
      sortOrder: "desc",
    });
    expect(toApiQuery({ ...base, tri: "n'importe quoi" }, "")).toMatchObject({
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });
});
