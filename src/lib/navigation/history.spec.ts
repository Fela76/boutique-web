import { beforeEach, describe, expect, it } from "vitest";
import { hasPreviousPage, noteVisit, resetVisits } from "./history";

describe("mémoire de navigation", () => {
  beforeEach(resetVisits);

  it("sans page précédente à l'ouverture", () => {
    noteVisit("/produits");
    expect(hasPreviousPage()).toBe(false);
  });

  it("une page précédente existe dès la deuxième page", () => {
    noteVisit("/produits");
    noteVisit("/stock/a-commander");
    expect(hasPreviousPage()).toBe(true);
  });

  it("un même chemin répété (rendu en double) ne compte qu'une fois", () => {
    noteVisit("/produits");
    noteVisit("/produits");
    expect(hasPreviousPage()).toBe(false);
  });
});
