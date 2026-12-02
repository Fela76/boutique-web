import { describe, expect, it } from "vitest";
import { toApiQuery, type InventoriesListState } from "./inventories-query";

const base: InventoriesListState = { q: "", statut: null, tri: "recents" };

describe("toApiQuery (écran Inventaires)", () => {
  it("par défaut : du plus récent au plus ancien", () => {
    expect(toApiQuery(base, "")).toEqual({ sortOrder: "desc" });
  });

  it("la recherche ne part qu'à 2 caractères", () => {
    expect(toApiQuery(base, "i")).toEqual({ sortOrder: "desc" });
    expect(toApiQuery(base, " inv ")).toEqual({ search: "inv", sortOrder: "desc" });
  });

  it("transmet l'état, et ignore un état inconnu écrit à la main dans l'adresse", () => {
    expect(toApiQuery({ ...base, statut: "VALIDE" }, "")).toEqual({
      statut: "VALIDE",
      sortOrder: "desc",
    });
    expect(toApiQuery({ ...base, statut: "BIZARRE" }, "")).toEqual({ sortOrder: "desc" });
  });

  it("trie dans l'autre sens, ou retombe sur le défaut", () => {
    expect(toApiQuery({ ...base, tri: "anciens" }, "").sortOrder).toBe("asc");
    expect(toApiQuery({ ...base, tri: "n'importe quoi" }, "").sortOrder).toBe("desc");
  });
});
