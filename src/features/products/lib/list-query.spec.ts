import { describe, expect, it } from "vitest";
import { isSortKey, toApiQuery, type ListState } from "./list-query";

const base: ListState = {
  q: "",
  categorie: null,
  etat: null,
  statut: null,
  tri: "nom-asc",
};

describe("toApiQuery", () => {
  it("par défaut : produits actifs, triés par nom", () => {
    expect(toApiQuery(base, "")).toEqual({
      actif: true,
      sortBy: "nom",
      sortOrder: "asc",
    });
  });

  it("n'envoie la recherche qu'à partir de 2 caractères, nettoyée", () => {
    expect(toApiQuery(base, "s")).not.toHaveProperty("search");
    expect(toApiQuery(base, " ")).not.toHaveProperty("search");
    expect(toApiQuery(base, "  sa ")).toMatchObject({ search: "sa" });
  });

  it("transmet les filtres de catégorie et d'état du stock", () => {
    const query = toApiQuery({ ...base, categorie: "c1", etat: "FAIBLE" }, "");
    expect(query).toMatchObject({ categoryId: "c1", etatStock: "FAIBLE" });
  });

  it("« Désactivés » montre les produits désactivés ; « Actifs » les actifs", () => {
    expect(toApiQuery({ ...base, statut: "desactives" }, "").actif).toBe(false);
    expect(toApiQuery({ ...base, statut: "actifs" }, "").actif).toBe(true);
  });

  it("traduit chaque tri en champ et sens, et retombe sur les derniers ajoutés si le tri est inconnu", () => {
    expect(toApiQuery({ ...base, tri: "prix-desc" }, "")).toMatchObject({
      sortBy: "prixVente",
      sortOrder: "desc",
    });
    expect(toApiQuery({ ...base, tri: "recents" }, "")).toMatchObject({
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    expect(toApiQuery({ ...base, tri: "n'importe quoi" }, "")).toMatchObject({
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });
});

describe("isSortKey", () => {
  it("reconnaît les tris connus", () => {
    expect(isSortKey("nom-asc")).toBe(true);
    expect(isSortKey("hasard")).toBe(false);
  });
});
